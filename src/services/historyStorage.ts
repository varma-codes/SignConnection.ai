import type { CommunicationHistoryRecord, GestureId } from '../types/gesture';
import { supabase } from './supabase';

const LOCAL_STORAGE_KEY = 'aigesturetalk_history_v1';
const OUTBOX_STORAGE_KEY = 'aigesturetalk_sync_outbox_v1';
const CLOUD_CACHE_KEY_PREFIX = 'aigesturetalk_cloud_cache_v1_';
const MAX_LOCAL_RECORDS = 500;

export const HISTORY_UPDATED_EVENT = 'aigesturetalk:history-updated';
export const SYNC_OUTBOX_UPDATED_EVENT = 'aigesturetalk:sync-outbox-updated';

interface UserSyncOutbox {
  upserts: CommunicationHistoryRecord[];
  deletes: string[];
  clearBeforeIso: string | null;
}

const inFlightFlushByUser = new Map<string, Promise<{ syncedCount: number; error?: string }>>();

function emitHistoryUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(HISTORY_UPDATED_EVENT));
  }
}

function emitOutboxUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SYNC_OUTBOX_UPDATED_EVENT));
  }
}

export function generateRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function readLocalHistory(): CommunicationHistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as CommunicationHistoryRecord[];
  } catch {
    return [];
  }
}

function writeLocalHistory(records: CommunicationHistoryRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_LOCAL_RECORDS)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function readAllOutboxes(): Record<string, UserSyncOutbox> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, UserSyncOutbox>)
      : {};
  } catch {
    return {};
  }
}

function readUserOutbox(userId: string): UserSyncOutbox {
  const all = readAllOutboxes();
  const entry = all[userId];
  return {
    upserts: Array.isArray(entry?.upserts) ? entry.upserts : [],
    deletes: Array.isArray(entry?.deletes) ? entry.deletes : [],
    clearBeforeIso:
      typeof entry?.clearBeforeIso === 'string' ? entry.clearBeforeIso : null,
  };
}

function writeUserOutbox(userId: string, outbox: UserSyncOutbox): void {
  if (typeof window === 'undefined') return;
  const all = readAllOutboxes();
  if (
    outbox.upserts.length === 0 &&
    outbox.deletes.length === 0 &&
    !outbox.clearBeforeIso
  ) {
    delete all[userId];
  } else {
    all[userId] = {
      upserts: outbox.upserts.slice(0, MAX_LOCAL_RECORDS),
      deletes: Array.from(new Set(outbox.deletes)),
      clearBeforeIso: outbox.clearBeforeIso,
    };
  }
  try {
    window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
  emitOutboxUpdated();
}

function readCloudCache(userId: string): CommunicationHistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${CLOUD_CACHE_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CommunicationHistoryRecord[]) : [];
  } catch {
    return [];
  }
}

function writeCloudCache(
  userId: string,
  records: CommunicationHistoryRecord[],
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${CLOUD_CACHE_KEY_PREFIX}${userId}`,
      JSON.stringify(records.slice(0, 200)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUserCloudCache(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${CLOUD_CACHE_KEY_PREFIX}${userId}`);
  } catch {
    // Ignore
  }
}

export function getPendingHistoryCount(userId: string | null): number {
  if (!userId) return 0;
  const outbox = readUserOutbox(userId);
  return (
    outbox.upserts.length +
    outbox.deletes.length +
    (outbox.clearBeforeIso ? 1 : 0)
  );
}

function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function mergeRecordsWithOutbox(
  cloudRecords: CommunicationHistoryRecord[],
  outbox: UserSyncOutbox,
): CommunicationHistoryRecord[] {
  const deleteSet = new Set(outbox.deletes);
  const clearCutoffMs = outbox.clearBeforeIso
    ? Date.parse(outbox.clearBeforeIso)
    : Number.NaN;

  const byId = new Map<string, CommunicationHistoryRecord>();

  for (const row of cloudRecords) {
    if (deleteSet.has(row.id)) continue;
    if (
      Number.isFinite(clearCutoffMs) &&
      Date.parse(row.created_at) <= clearCutoffMs
    ) {
      continue;
    }
    byId.set(row.id, {
      ...row,
      storage_source: 'supabase',
      sync_status: 'synced',
    });
  }

  for (const pending of outbox.upserts) {
    if (deleteSet.has(pending.id)) continue;
    byId.set(pending.id, {
      ...pending,
      storage_source: 'local',
      sync_status: 'pending',
    });
  }

  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  );
}

export async function flushHistoryOutbox(
  userId: string | null,
): Promise<{ syncedCount: number; error?: string }> {
  if (!userId || !supabase) return { syncedCount: 0 };
  if (!isBrowserOnline()) {
    return {
      syncedCount: 0,
      error: 'Device is offline. Queued changes will retry when connected.',
    };
  }

  const existingPromise = inFlightFlushByUser.get(userId);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async (): Promise<{ syncedCount: number; error?: string }> => {
    const outbox = readUserOutbox(userId);
    let syncedCount = 0;

    if (
      outbox.upserts.length === 0 &&
      outbox.deletes.length === 0 &&
      !outbox.clearBeforeIso
    ) {
      return { syncedCount: 0 };
    }

    try {
      if (outbox.clearBeforeIso) {
        const { error } = await supabase
          .from('communication_history')
          .delete()
          .eq('user_id', userId)
          .lte('created_at', outbox.clearBeforeIso);
        if (error) throw error;
        outbox.clearBeforeIso = null;
        syncedCount += 1;
        writeUserOutbox(userId, outbox);
      }

      if (outbox.deletes.length > 0) {
        const { error } = await supabase
          .from('communication_history')
          .delete()
          .eq('user_id', userId)
          .in('id', outbox.deletes);
        if (error) throw error;
        syncedCount += outbox.deletes.length;
        outbox.deletes = [];
        writeUserOutbox(userId, outbox);
      }

      if (outbox.upserts.length > 0) {
        const payload = outbox.upserts.map((item) => ({
          id: item.id,
          user_id: userId,
          gesture_id: item.gesture_id,
          gesture_name: item.gesture_name,
          gesture_symbol: item.gesture_symbol,
          recognized_message: item.recognized_message,
          confidence_score: item.confidence_score,
          created_at: item.created_at,
        }));

        const { error } = await supabase
          .from('communication_history')
          .upsert(payload, { onConflict: 'id' });
        if (error) throw error;

        syncedCount += outbox.upserts.length;
        outbox.upserts = [];
        writeUserOutbox(userId, outbox);
      }

      if (syncedCount > 0) {
        emitHistoryUpdated();
      }
      return { syncedCount };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sync pending entries.';
      return { syncedCount, error: msg };
    } finally {
      inFlightFlushByUser.delete(userId);
    }
  })();

  inFlightFlushByUser.set(userId, task);
  return task;
}

export interface AddHistoryInput {
  gesture_id: GestureId;
  gesture_name: string;
  gesture_symbol: string;
  recognized_message: string;
  confidence_score: number;
}

export async function listHistory(
  userId: string | null,
): Promise<{
  records: CommunicationHistoryRecord[];
  warning?: string;
  backendReachable?: boolean;
}> {
  if (userId && supabase) {
    const outbox = readUserOutbox(userId);

    if (!isBrowserOnline()) {
      return {
        records: mergeRecordsWithOutbox(readCloudCache(userId), outbox),
        warning:
          'You are offline. Showing cached cloud records and pending local entries.',
        backendReachable: false,
      };
    }

    // Attempt safe background flush first so merged results stay accurate
    if (
      outbox.upserts.length > 0 ||
      outbox.deletes.length > 0 ||
      outbox.clearBeforeIso
    ) {
      await flushHistoryOutbox(userId);
    }

    try {
      const { data, error } = await supabase
        .from('communication_history')
        .select(
          'id, user_id, gesture_id, gesture_name, gesture_symbol, recognized_message, confidence_score, created_at',
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;
      const mapped = (data ?? []).map((row) => ({
        ...(row as CommunicationHistoryRecord),
        storage_source: 'supabase' as const,
        sync_status: 'synced' as const,
      }));
      writeCloudCache(userId, mapped);
      const latestOutbox = readUserOutbox(userId);
      return {
        records: mergeRecordsWithOutbox(mapped, latestOutbox),
        backendReachable: true,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Supabase database.';
      const cached = readCloudCache(userId);
      return {
        records: mergeRecordsWithOutbox(
          cached.length > 0 ? cached : readLocalHistory(),
          outbox,
        ),
        warning: `Cloud backend unavailable (${message}). Showing cached records and queued entries safely.`,
        backendReachable: false,
      };
    }
  }

  return { records: readLocalHistory(), backendReachable: true };
}

export async function addHistoryRecord(
  input: AddHistoryInput,
  userId: string | null,
): Promise<{ record: CommunicationHistoryRecord; warning?: string }> {
  const localRecord: CommunicationHistoryRecord = {
    id: generateRecordId(),
    user_id: userId,
    gesture_id: input.gesture_id,
    gesture_name: input.gesture_name,
    gesture_symbol: input.gesture_symbol,
    recognized_message: input.recognized_message,
    confidence_score: Number(input.confidence_score.toFixed(4)),
    created_at: new Date().toISOString(),
    storage_source: userId && supabase ? 'supabase' : 'local',
    sync_status: userId && supabase ? 'synced' : undefined,
  };

  if (userId && supabase) {
    const queuePending = (reason: string) => {
      const outbox = readUserOutbox(userId);
      const pendingRecord: CommunicationHistoryRecord = {
        ...localRecord,
        storage_source: 'local',
        sync_status: 'pending',
      };
      if (!outbox.upserts.some((item) => item.id === pendingRecord.id)) {
        outbox.upserts = [pendingRecord, ...outbox.upserts];
        writeUserOutbox(userId, outbox);
      }
      emitHistoryUpdated();
      return {
        record: pendingRecord,
        warning: reason,
      };
    };

    if (!isBrowserOnline()) {
      return queuePending(
        'Offline: message saved locally in retry queue and will sync automatically when connected.',
      );
    }

    try {
      const { data, error } = await supabase
        .from('communication_history')
        .upsert(
          {
            id: localRecord.id,
            user_id: userId,
            gesture_id: localRecord.gesture_id,
            gesture_name: localRecord.gesture_name,
            gesture_symbol: localRecord.gesture_symbol,
            recognized_message: localRecord.recognized_message,
            confidence_score: localRecord.confidence_score,
            created_at: localRecord.created_at,
          },
          { onConflict: 'id' },
        )
        .select()
        .maybeSingle();

      if (error) throw error;
      const syncedRecord: CommunicationHistoryRecord = {
        ...((data as CommunicationHistoryRecord | null) ?? localRecord),
        storage_source: 'supabase',
        sync_status: 'synced',
      };

      const cached = readCloudCache(userId).filter((r) => r.id !== syncedRecord.id);
      writeCloudCache(userId, [syncedRecord, ...cached]);
      emitHistoryUpdated();
      return { record: syncedRecord };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database connection error.';
      return queuePending(
        `Saved in retry queue because cloud sync failed (${msg}).`,
      );
    }
  }

  const existing = readLocalHistory();
  writeLocalHistory([localRecord, ...existing]);
  emitHistoryUpdated();
  return { record: localRecord };
}

export async function deleteHistoryRecord(
  id: string,
  userId: string | null,
): Promise<{ warning?: string }> {
  if (userId && supabase) {
    const outbox = readUserOutbox(userId);
    const wasOnlyPending = outbox.upserts.some((item) => item.id === id);
    if (wasOnlyPending) {
      outbox.upserts = outbox.upserts.filter((item) => item.id !== id);
      writeUserOutbox(userId, outbox);
      emitHistoryUpdated();
      return {};
    }

    // Remove from local cloud cache immediately for snappy UI
    const cached = readCloudCache(userId).filter((item) => item.id !== id);
    writeCloudCache(userId, cached);

    if (!isBrowserOnline()) {
      outbox.deletes.push(id);
      writeUserOutbox(userId, outbox);
      emitHistoryUpdated();
      return {
        warning:
          'Offline: deletion queued locally and will remove from cloud when reconnected.',
      };
    }

    try {
      const { error } = await supabase
        .from('communication_history')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (error) throw error;
      emitHistoryUpdated();
      return {};
    } catch (err) {
      outbox.deletes.push(id);
      writeUserOutbox(userId, outbox);
      emitHistoryUpdated();
      const msg = err instanceof Error ? err.message : 'Database delete failed.';
      return {
        warning: `Cloud delete queued for retry (${msg}).`,
      };
    }
  }

  const next = readLocalHistory().filter((item) => item.id !== id);
  writeLocalHistory(next);
  emitHistoryUpdated();
  return {};
}

export async function clearAllHistory(
  userId: string | null,
): Promise<{ warning?: string }> {
  if (userId && supabase) {
    const nowIso = new Date().toISOString();
    writeCloudCache(userId, []);

    if (!isBrowserOnline()) {
      writeUserOutbox(userId, {
        upserts: [],
        deletes: [],
        clearBeforeIso: nowIso,
      });
      emitHistoryUpdated();
      return {
        warning:
          'Offline: history cleared locally and queued to clear cloud records when connected.',
      };
    }

    try {
      const { error } = await supabase
        .from('communication_history')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;
      writeUserOutbox(userId, { upserts: [], deletes: [], clearBeforeIso: null });
      emitHistoryUpdated();
      return {};
    } catch (err) {
      writeUserOutbox(userId, {
        upserts: [],
        deletes: [],
        clearBeforeIso: nowIso,
      });
      emitHistoryUpdated();
      const msg = err instanceof Error ? err.message : 'Database clear failed.';
      return {
        warning: `Cloud clear queued for retry (${msg}).`,
      };
    }
  }

  writeLocalHistory([]);
  emitHistoryUpdated();
  return {};
}

export async function migrateGuestHistoryToCloud(
  userId: string,
): Promise<{ migratedCount: number; error?: string }> {
  if (!supabase || !userId) return { migratedCount: 0 };
  const guestEntries = readLocalHistory();
  if (guestEntries.length === 0) return { migratedCount: 0 };

  if (!isBrowserOnline()) {
    return {
      migratedCount: 0,
      error: 'Connect to the internet to sync guest messages to your cloud account.',
    };
  }

  try {
    const payload = guestEntries.map((item) => ({
      id: item.id,
      user_id: userId,
      gesture_id: item.gesture_id,
      gesture_name: item.gesture_name,
      gesture_symbol: item.gesture_symbol,
      recognized_message: item.recognized_message,
      confidence_score: item.confidence_score,
      created_at: item.created_at,
    }));

    const { error } = await supabase
      .from('communication_history')
      .upsert(payload, { onConflict: 'id' });
    if (error) throw error;

    writeLocalHistory([]);
    emitHistoryUpdated();
    return { migratedCount: payload.length };
  } catch (err) {
    return {
      migratedCount: 0,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to migrate local guest history.',
    };
  }
}

export function filterHistoryRecords(
  records: CommunicationHistoryRecord[],
  filters: { search: string; gestureId: 'all' | GestureId },
): CommunicationHistoryRecord[] {
  const query = filters.search.trim().toLowerCase();
  return records.filter((item) => {
    if (filters.gestureId !== 'all' && item.gesture_id !== filters.gestureId) {
      return false;
    }
    if (!query) return true;
    return (
      item.recognized_message.toLowerCase().includes(query) ||
      item.gesture_name.toLowerCase().includes(query)
    );
  });
}
