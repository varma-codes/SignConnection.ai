import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getBrowserCapabilities,
  queryCameraPermissionState,
  triggerHapticFeedback,
} from '../services/deviceCapabilities';
import * as supabaseModule from '../services/supabase';
import {
  addHistoryRecord,
  clearAllHistory,
  deleteHistoryRecord,
  flushHistoryOutbox,
  getPendingHistoryCount,
  listHistory,
  migrateGuestHistoryToCloud,
} from '../services/historyStorage';

describe('Offline-Resilient Sync Queue & Browser Capabilities', () => {
  const originalOnline = navigator.onLine;
  const originalVibrate = navigator.vibrate;

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: originalOnline,
    });
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: originalVibrate,
    });
    vi.restoreAllMocks();
  });

  it('queues cloud history safely when offline and flushes idempotently without duplicates on reconnect', async () => {
    const upsertCalls: Array<{ rows: Array<Record<string, unknown>>; opts: unknown }> = [];
    const storedRows = new Map<string, Record<string, unknown>>();

    const mockSupabase = {
      from: vi.fn(() => ({
        upsert: (rows: unknown, opts: unknown) => {
          const arr = Array.isArray(rows) ? rows : [rows];
          upsertCalls.push({ rows: arr, opts });
          for (const r of arr) {
            storedRows.set(String(r.id), r);
          }
          return {
            select: () => ({
              maybeSingle: async () => ({ data: arr[0], error: null }),
            }),
            error: null,
          };
        },
        select: () => ({
          eq: () => ({
            order: () => ({
              limit: async () => ({
                data: Array.from(storedRows.values()),
                error: null,
              }),
            }),
          }),
        }),
        delete: () => ({
          eq: () => ({
            eq: async () => ({ error: null }),
            in: async (_col: string, ids: string[]) => {
              ids.forEach((id) => storedRows.delete(id));
              return { error: null };
            },
            lte: async () => ({ error: null }),
          }),
        }),
      })),
    };

    const originalClient = supabaseModule.supabase;
    Object.defineProperty(supabaseModule, 'supabase', {
      configurable: true,
      value: mockSupabase,
    });

    try {
      // Simulate offline while signed in
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: false,
      });

      const offlineRes = await addHistoryRecord(
        {
          gesture_id: 'thumbs_up',
          gesture_name: 'THUMBS UP',
          gesture_symbol: '👍',
          recognized_message: 'Yes, everything is okay.',
          confidence_score: 0.95,
        },
        'user-123',
      );

      expect(offlineRes.record.sync_status).toBe('pending');
      expect(offlineRes.warning).toContain('retry queue');
      expect(getPendingHistoryCount('user-123')).toBe(1);

      // Listing offline returns the queued record without losing it
      const offlineListed = await listHistory('user-123');
      expect(offlineListed.backendReachable).toBe(false);
      expect(offlineListed.records).toHaveLength(1);
      expect(offlineListed.records[0].id).toBe(offlineRes.record.id);

      // Come back online and flush twice -> idempotent upsert on 'id' creates only 1 stored row
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: true,
      });

      const flush1 = await flushHistoryOutbox('user-123');
      const flush2 = await flushHistoryOutbox('user-123');

      expect(flush1.syncedCount).toBe(1);
      expect(flush2.syncedCount).toBe(0);
      expect(getPendingHistoryCount('user-123')).toBe(0);
      expect(storedRows.size).toBe(1);
      expect(upsertCalls[0].opts).toEqual({ onConflict: 'id' });

      const onlineListed = await listHistory('user-123');
      expect(onlineListed.backendReachable).toBe(true);
      expect(onlineListed.records).toHaveLength(1);
      expect(onlineListed.records[0].sync_status).toBe('synced');

      // Delete pending-only record offline without error
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: false,
      });
      const offlineRes2 = await addHistoryRecord(
        {
          gesture_id: 'ok_sign',
          gesture_name: 'OK SIGN',
          gesture_symbol: '👌',
          recognized_message: 'Everything is good.',
          confidence_score: 0.9,
        },
        'user-123',
      );
      expect(getPendingHistoryCount('user-123')).toBe(1);
      await deleteHistoryRecord(offlineRes2.record.id, 'user-123');
      expect(getPendingHistoryCount('user-123')).toBe(0);

      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: true,
      });
      await clearAllHistory('user-123');

      // Migrate Guest Mode history into account
      await addHistoryRecord(
        {
          gesture_id: 'shaka',
          gesture_name: 'SHAKA GESTURE',
          gesture_symbol: '🤙',
          recognized_message: 'Please call me.',
          confidence_score: 0.92,
        },
        null,
      );
      const migrated = await migrateGuestHistoryToCloud('user-123');
      expect(migrated.migratedCount).toBe(1);
    } finally {
      Object.defineProperty(supabaseModule, 'supabase', {
        configurable: true,
        value: originalClient,
      });
    }
  });

  it('safely probes browser capabilities and handles missing Vibration / Permissions APIs', async () => {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: undefined,
    });
    expect(triggerHapticFeedback(true, 40)).toEqual({
      supported: false,
      triggered: false,
    });

    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: vibrateMock,
    });
    expect(triggerHapticFeedback(false, 40)).toEqual({
      supported: true,
      triggered: false,
    });
    expect(triggerHapticFeedback(true, [35, 30])).toEqual({
      supported: true,
      triggered: true,
    });
    expect(vibrateMock).toHaveBeenCalledWith([35, 30]);

    const caps = getBrowserCapabilities();
    expect(typeof caps.cameraSupported).toBe('boolean');
    expect(typeof caps.speechSupported).toBe('boolean');
    expect(typeof caps.orientationSupported).toBe('boolean');
    expect(caps.vibrationSupported).toBe(true);

    const perm = await queryCameraPermissionState();
    expect(['granted', 'denied', 'prompt', 'unknown']).toContain(perm);
  });
});
