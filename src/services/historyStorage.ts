import type { CommunicationHistoryRecord, GestureId } from '../types/gesture';
import { supabase } from './supabase';

const LOCAL_STORAGE_KEY = 'aigesturetalk_history_v1';
const MAX_LOCAL_RECORDS = 500;

export const HISTORY_UPDATED_EVENT = 'aigesturetalk:history-updated';

function emitHistoryUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(HISTORY_UPDATED_EVENT));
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

export interface AddHistoryInput {
  gesture_id: GestureId;
  gesture_name: string;
  gesture_symbol: string;
  recognized_message: string;
  confidence_score: number;
}

export async function listHistory(
  userId: string | null,
): Promise<{ records: CommunicationHistoryRecord[]; warning?: string }> {
  if (userId && supabase) {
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
      }));
      return { records: mapped };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Supabase database.';
      return {
        records: readLocalHistory(),
        warning: `Cloud history unavailable (${message}). Showing local browser history instead.`,
      };
    }
  }

  return { records: readLocalHistory() };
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
  };

  if (userId && supabase) {
    try {
      const { data, error } = await supabase
        .from('communication_history')
        .insert({
          id: localRecord.id,
          user_id: userId,
          gesture_id: localRecord.gesture_id,
          gesture_name: localRecord.gesture_name,
          gesture_symbol: localRecord.gesture_symbol,
          recognized_message: localRecord.recognized_message,
          confidence_score: localRecord.confidence_score,
        })
        .select()
        .single();

      if (error) throw error;
      emitHistoryUpdated();
      return {
        record: {
          ...(data as CommunicationHistoryRecord),
          storage_source: 'supabase',
        },
      };
    } catch (err) {
      // Save locally so the user never loses recognized communication offline
      const existing = readLocalHistory();
      const fallbackRecord: CommunicationHistoryRecord = {
        ...localRecord,
        user_id: null,
        storage_source: 'local',
      };
      writeLocalHistory([fallbackRecord, ...existing]);
      emitHistoryUpdated();

      const msg = err instanceof Error ? err.message : 'Database connection error.';
      return {
        record: fallbackRecord,
        warning: `Saved locally because cloud sync failed (${msg}).`,
      };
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
      const msg = err instanceof Error ? err.message : 'Database delete failed.';
      return { warning: `Could not delete cloud record: ${msg}` };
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
    try {
      const { error } = await supabase
        .from('communication_history')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;
      emitHistoryUpdated();
      return {};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database clear failed.';
      return { warning: `Could not clear cloud history: ${msg}` };
    }
  }

  writeLocalHistory([]);
  emitHistoryUpdated();
  return {};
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
