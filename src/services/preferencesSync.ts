import {
  applyRemoteRegistrySnapshot,
  exportRegistrySnapshot,
  getFavoriteGestureIds,
  getRecentlyUsedGestureIds,
  mergeRemotePreferencesLists,
} from './gestureRegistry';
import { supabase } from './supabase';
import type { AccessibilitySettings } from '../types/gesture';
import type { SpeechOptions } from './speech';

const PENDING_META_SYNC_KEY = 'aigesturetalk_pending_meta_sync_v1';

interface PendingMetaFlags {
  preferences: boolean;
  registry: boolean;
}

function readPendingMeta(userId: string): PendingMetaFlags {
  if (typeof window === 'undefined') return { preferences: false, registry: false };
  try {
    const raw = window.localStorage.getItem(`${PENDING_META_SYNC_KEY}_${userId}`);
    if (!raw) return { preferences: false, registry: false };
    const parsed = JSON.parse(raw) as Partial<PendingMetaFlags>;
    return {
      preferences: Boolean(parsed.preferences),
      registry: Boolean(parsed.registry),
    };
  } catch {
    return { preferences: false, registry: false };
  }
}

function writePendingMeta(userId: string, flags: PendingMetaFlags): void {
  if (typeof window === 'undefined') return;
  try {
    if (!flags.preferences && !flags.registry) {
      window.localStorage.removeItem(`${PENDING_META_SYNC_KEY}_${userId}`);
    } else {
      window.localStorage.setItem(
        `${PENDING_META_SYNC_KEY}_${userId}`,
        JSON.stringify(flags),
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function hasPendingMetaSync(userId: string | null): boolean {
  if (!userId) return false;
  const flags = readPendingMeta(userId);
  return flags.preferences || flags.registry;
}

export function markPreferencesPendingSync(userId: string): void {
  const current = readPendingMeta(userId);
  writePendingMeta(userId, { ...current, preferences: true });
}

export function markRegistryPendingSync(userId: string): void {
  const current = readPendingMeta(userId);
  writePendingMeta(userId, { ...current, registry: true });
}

export async function pushUserPreferencesToCloud(
  userId: string,
  payload: {
    accessibility: AccessibilitySettings;
    speech: SpeechOptions;
    hapticsEnabled: boolean;
  },
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !userId) return { ok: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    markPreferencesPendingSync(userId);
    return { ok: false, error: 'Offline: preferences queued for sync.' };
  }

  try {
    const { error } = await supabase.from('user_preferences').upsert(
      {
        user_id: userId,
        accessibility: payload.accessibility,
        speech: payload.speech,
        haptics_enabled: payload.hapticsEnabled,
        favorite_gestures: getFavoriteGestureIds(),
        recent_gestures: getRecentlyUsedGestureIds(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );

    if (error) throw error;
    const current = readPendingMeta(userId);
    writePendingMeta(userId, { ...current, preferences: false });
    return { ok: true };
  } catch (err) {
    markPreferencesPendingSync(userId);
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to sync preferences.',
    };
  }
}

export async function pushGestureRegistryToCloud(
  userId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !userId) return { ok: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    markRegistryPendingSync(userId);
    return { ok: false, error: 'Offline: gesture library changes queued.' };
  }

  try {
    const snapshot = exportRegistrySnapshot();
    const { error } = await supabase.from('user_gesture_registry').upsert(
      {
        user_id: userId,
        overrides: snapshot.overrides,
        custom_gestures: snapshot.customGestures,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );

    if (error) throw error;
    const current = readPendingMeta(userId);
    writePendingMeta(userId, { ...current, registry: false });
    return { ok: true };
  } catch (err) {
    markRegistryPendingSync(userId);
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to sync gesture registry.',
    };
  }
}

export async function pullSharedAccountData(
  userId: string,
  callbacks: {
    applyRemoteAccessibility: (
      settings: Partial<AccessibilitySettings>,
      hapticsEnabled?: boolean,
    ) => void;
    applyRemoteSpeechOptions: (speech: Partial<SpeechOptions>) => void;
  },
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !userId) return { ok: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'Offline' };
  }

  try {
    const [prefRes, regRes] = await Promise.all([
      supabase
        .from('user_preferences')
        .select('accessibility, speech, haptics_enabled, favorite_gestures, recent_gestures')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('user_gesture_registry')
        .select('overrides, custom_gestures')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (prefRes.error) throw prefRes.error;
    if (regRes.error) throw regRes.error;

    if (prefRes.data) {
      const row = prefRes.data as {
        accessibility?: Partial<AccessibilitySettings>;
        speech?: Partial<SpeechOptions>;
        haptics_enabled?: boolean;
        favorite_gestures?: string[];
        recent_gestures?: string[];
      };

      if (row.accessibility || typeof row.haptics_enabled === 'boolean') {
        callbacks.applyRemoteAccessibility(
          row.accessibility ?? {},
          row.haptics_enabled,
        );
      }
      if (row.speech) {
        callbacks.applyRemoteSpeechOptions(row.speech);
      }
      mergeRemotePreferencesLists(
        Array.isArray(row.favorite_gestures) ? row.favorite_gestures : [],
        Array.isArray(row.recent_gestures) ? row.recent_gestures : [],
      );
    }

    if (regRes.data) {
      const row = regRes.data as {
        overrides?: Record<string, never>;
        custom_gestures?: never[];
      };
      applyRemoteRegistrySnapshot({
        overrides: row.overrides ?? {},
        customGestures: row.custom_gestures ?? [],
      });
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to fetch shared account settings.',
    };
  }
}
