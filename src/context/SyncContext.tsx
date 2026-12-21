import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  PREFERENCES_LOCAL_CHANGED_EVENT,
  useAccessibility,
} from './AccessibilityContext';
import { useAuth } from './AuthContext';
import { useSpeech } from './SpeechContext';
import { REGISTRY_UPDATED_EVENT } from '../services/gestureRegistry';
import {
  flushHistoryOutbox,
  getPendingHistoryCount,
  SYNC_OUTBOX_UPDATED_EVENT,
} from '../services/historyStorage';
import {
  hasPendingMetaSync,
  pullSharedAccountData,
  pushGestureRegistryToCloud,
  pushUserPreferencesToCloud,
} from '../services/preferencesSync';

interface SyncContextValue {
  isOnline: boolean;
  backendReachable: boolean | null;
  pendingCount: number;
  hasPendingSettingsSync: boolean;
  isSyncing: boolean;
  lastSyncError: string | null;
  lastSyncedAt: string | null;
  retrySync: () => Promise<void>;
  reportBackendStatus: (reachable: boolean, error?: string | null) => void;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user, isConfigured } = useAuth();
  const {
    settings: a11ySettings,
    hapticsEnabled,
    applyRemoteAccessibility,
  } = useAccessibility();
  const { options: speechOptions, applyRemoteSpeechOptions } = useSpeech();

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);
  const [pendingCount, setPendingCount] = useState<number>(() =>
    getPendingHistoryCount(user?.id ?? null),
  );
  const [hasPendingSettingsSync, setHasPendingSettingsSync] = useState<boolean>(() =>
    hasPendingMetaSync(user?.id ?? null),
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const latestPrefsRef = useRef({
    accessibility: a11ySettings,
    speech: speechOptions,
    hapticsEnabled,
  });
  latestPrefsRef.current = {
    accessibility: a11ySettings,
    speech: speechOptions,
    hapticsEnabled,
  };

  const refreshPendingCounters = useCallback(() => {
    const uid = user?.id ?? null;
    setPendingCount(getPendingHistoryCount(uid));
    setHasPendingSettingsSync(hasPendingMetaSync(uid));
  }, [user?.id]);

  const retrySync = useCallback(async () => {
    const uid = user?.id ?? null;
    if (!uid || !isConfigured) {
      refreshPendingCounters();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      setBackendReachable(false);
      setLastSyncError('Device is offline. Pending items will sync automatically once online.');
      refreshPendingCounters();
      return;
    }

    setIsSyncing(true);
    try {
      const historyRes = await flushHistoryOutbox(uid);
      const prefRes = await pushUserPreferencesToCloud(uid, latestPrefsRef.current);
      const regRes = await pushGestureRegistryToCloud(uid);

      const errorMsg = historyRes.error ?? prefRes.error ?? regRes.error ?? null;
      if (errorMsg) {
        setLastSyncError(errorMsg);
        setBackendReachable(false);
      } else {
        setLastSyncError(null);
        setBackendReachable(true);
        setLastSyncedAt(new Date().toISOString());
      }
    } finally {
      setIsSyncing(false);
      refreshPendingCounters();
    }
  }, [isConfigured, refreshPendingCounters, user?.id]);

  // Network online / offline listeners + automatic flush when returning online
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void retrySync();
    };
    const onOffline = () => {
      setIsOnline(false);
      setBackendReachable(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [retrySync]);

  // Track outbox counter updates
  useEffect(() => {
    refreshPendingCounters();
    window.addEventListener(SYNC_OUTBOX_UPDATED_EVENT, refreshPendingCounters);
    return () => {
      window.removeEventListener(
        SYNC_OUTBOX_UPDATED_EVENT,
        refreshPendingCounters,
      );
    };
  }, [refreshPendingCounters]);

  // Initial pull & retry flush when user authenticates
  useEffect(() => {
    const uid = user?.id ?? null;
    if (!uid || !isConfigured) {
      setBackendReachable(null);
      setLastSyncError(null);
      return;
    }

    let cancelled = false;
    async function syncOnSignIn() {
      if (!uid) return;
      setIsSyncing(true);
      try {
        const histRes = await flushHistoryOutbox(uid);
        const pullRes = await pullSharedAccountData(uid, {
          applyRemoteAccessibility,
          applyRemoteSpeechOptions,
        });
        if (cancelled) return;
        const err = histRes.error ?? pullRes.error ?? null;
        if (err) {
          setLastSyncError(err);
          setBackendReachable(false);
        } else {
          setLastSyncError(null);
          setBackendReachable(true);
          setLastSyncedAt(new Date().toISOString());
        }
      } finally {
        if (!cancelled) {
          setIsSyncing(false);
          refreshPendingCounters();
        }
      }
    }

    void syncOnSignIn();
    return () => {
      cancelled = true;
    };
  }, [
    applyRemoteAccessibility,
    applyRemoteSpeechOptions,
    isConfigured,
    refreshPendingCounters,
    user?.id,
  ]);

  // Debounced sync when local preferences or registry change while signed in
  useEffect(() => {
    const uid = user?.id ?? null;
    if (!uid || !isConfigured) return;

    let prefTimer: number | undefined;
    let regTimer: number | undefined;

    const onLocalPrefChange = () => {
      if (prefTimer) window.clearTimeout(prefTimer);
      prefTimer = window.setTimeout(() => {
        void pushUserPreferencesToCloud(uid, latestPrefsRef.current).then(
          (res) => {
            if (!res.ok && res.error) setLastSyncError(res.error);
            refreshPendingCounters();
          },
        );
      }, 650);
    };

    const onRegistryChange = (event: Event) => {
      const custom = event as CustomEvent<{ source?: 'local' | 'remote' }>;
      if (custom.detail?.source === 'remote') return;

      if (regTimer) window.clearTimeout(regTimer);
      regTimer = window.setTimeout(() => {
        void Promise.all([
          pushGestureRegistryToCloud(uid),
          pushUserPreferencesToCloud(uid, latestPrefsRef.current),
        ]).then(([regRes, prefRes]) => {
          const err = regRes.error ?? prefRes.error;
          if (err) setLastSyncError(err);
          refreshPendingCounters();
        });
      }, 650);
    };

    window.addEventListener(PREFERENCES_LOCAL_CHANGED_EVENT, onLocalPrefChange);
    window.addEventListener(REGISTRY_UPDATED_EVENT, onRegistryChange);
    return () => {
      if (prefTimer) window.clearTimeout(prefTimer);
      if (regTimer) window.clearTimeout(regTimer);
      window.removeEventListener(
        PREFERENCES_LOCAL_CHANGED_EVENT,
        onLocalPrefChange,
      );
      window.removeEventListener(REGISTRY_UPDATED_EVENT, onRegistryChange);
    };
  }, [isConfigured, refreshPendingCounters, user?.id]);

  const reportBackendStatus = useCallback(
    (reachable: boolean, error: string | null = null) => {
      setBackendReachable(reachable);
      if (error) {
        setLastSyncError(error);
      } else if (reachable) {
        setLastSyncError(null);
        setLastSyncedAt(new Date().toISOString());
      }
    },
    [],
  );

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        backendReachable,
        pendingCount,
        hasPendingSettingsSync,
        isSyncing,
        lastSyncError,
        lastSyncedAt,
        retrySync,
        reportBackendStatus,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

const noopAsync = async () => {};
const noopReport = () => {};

const FALLBACK_SYNC_VALUE: SyncContextValue = {
  isOnline: true,
  backendReachable: null,
  pendingCount: 0,
  hasPendingSettingsSync: false,
  isSyncing: false,
  lastSyncError: null,
  lastSyncedAt: null,
  retrySync: noopAsync,
  reportBackendStatus: noopReport,
};

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (ctx) return ctx;
  return FALLBACK_SYNC_VALUE;
}
