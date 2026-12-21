import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Cloud,
  CloudUpload,
  HardDrive,
  History as HistoryIcon,
  RefreshCw,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  getAllGestures,
  REGISTRY_UPDATED_EVENT,
} from '../services/gestureRegistry';
import {
  clearAllHistory,
  deleteHistoryRecord,
  filterHistoryRecords,
  HISTORY_UPDATED_EVENT,
  listHistory,
  migrateGuestHistoryToCloud,
  readLocalHistory,
} from '../services/historyStorage';
import { useAuth } from '../context/AuthContext';
import { useSpeech } from '../context/SpeechContext';
import { useSync } from '../context/SyncContext';
import { StatusBadge } from '../components/StatusBadge';
import type { CommunicationHistoryRecord, GestureId } from '../types/gesture';

function formatDateAndTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { date: 'Unknown date', time: '' };
  }
  return {
    date: d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    time: d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

export function HistoryPage() {
  const { user, isConfigured, openAuthModal } = useAuth();
  const { speak, unlockMobileSpeech, isSupported: speechSupported } = useSpeech();
  const {
    isOnline,
    pendingCount,
    isSyncing,
    retrySync,
    reportBackendStatus,
  } = useSync();

  const [records, setRecords] = useState<CommunicationHistoryRecord[]>([]);
  const [gestures, setGestures] = useState(() => getAllGestures());
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [gestureFilter, setGestureFilter] = useState<'all' | GestureId>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [guestEntriesCount, setGuestEntriesCount] = useState<number>(() =>
    readLocalHistory().length,
  );
  const [migratingGuest, setMigratingGuest] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    const res = await listHistory(user?.id ?? null);
    setRecords(res.records);
    setWarning(res.warning ?? null);
    setGuestEntriesCount(readLocalHistory().length);
    if (user?.id && typeof res.backendReachable === 'boolean') {
      reportBackendStatus(res.backendReachable, res.warning ?? null);
    }
    setLoading(false);
  }, [reportBackendStatus, user?.id]);

  useEffect(() => {
    void loadRecords();
    const onUpdated = () => void loadRecords();
    const onRegistryUpdated = () => setGestures(getAllGestures());
    window.addEventListener(HISTORY_UPDATED_EVENT, onUpdated);
    window.addEventListener(REGISTRY_UPDATED_EVENT, onRegistryUpdated);
    return () => {
      window.removeEventListener(HISTORY_UPDATED_EVENT, onUpdated);
      window.removeEventListener(REGISTRY_UPDATED_EVENT, onRegistryUpdated);
    };
  }, [loadRecords]);

  const filteredRecords = useMemo(
    () =>
      filterHistoryRecords(records, {
        search: searchQuery,
        gestureId: gestureFilter,
      }),
    [records, searchQuery, gestureFilter],
  );

  const recentThree = useMemo(() => records.slice(0, 3), [records]);

  const handleDeleteOne = async (id: string) => {
    const res = await deleteHistoryRecord(id, user?.id ?? null);
    if (res.warning) {
      setWarning(res.warning);
    } else {
      setRecords((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleClearAll = async () => {
    const res = await clearAllHistory(user?.id ?? null);
    setConfirmClearOpen(false);
    if (res.warning) {
      setWarning(res.warning);
    } else {
      setRecords([]);
    }
  };

  const handleMigrateGuestHistory = async () => {
    if (!user?.id) return;
    setMigratingGuest(true);
    const res = await migrateGuestHistoryToCloud(user.id);
    setMigratingGuest(false);
    if (res.error) {
      setWarning(res.error);
    } else {
      setGuestEntriesCount(0);
      await loadRecords();
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">
            <HistoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Text Logs Only • Zero Video Stored
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Communication History
          </h1>
          <p className="gt-text-muted mt-1 text-sm text-slate-600 sm:text-base">
            Review, replay, search, or delete your confirmed gesture messages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user ? (
            <StatusBadge tone="teal">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              Cloud Synced ({user.email})
            </StatusBadge>
          ) : (
            <StatusBadge tone="info">
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              Guest Mode (Browser Local Storage)
            </StatusBadge>
          )}

          {user && pendingCount > 0 && (
            <button
              type="button"
              onClick={() => void retrySync()}
              disabled={!isOnline || isSyncing}
              className="gt-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isSyncing ? 'Syncing...' : `Retry Sync (${pendingCount})`}
            </button>
          )}

          {!user && isConfigured && (
            <button
              type="button"
              onClick={openAuthModal}
              className="gt-btn-secondary min-h-[44px] rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-sky-800 hover:bg-sky-50"
            >
              Sign In for Cloud Sync
            </button>
          )}
        </div>
      </div>

      {warning && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{warning}</span>
        </div>
      )}

      {/* Optional Guest -> Account Migration Prompt */}
      {user && guestEntriesCount > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CloudUpload className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
            <div>
              <p className="font-bold">
                {guestEntriesCount} local Guest Mode message
                {guestEntriesCount === 1 ? '' : 's'} found on this device
              </p>
              <p className="text-xs text-sky-900">
                Upload them safely to your shared account so they appear across all your
                devices.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={migratingGuest || !isOnline}
            onClick={() => void handleMigrateGuestHistory()}
            className="gt-btn-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-50"
          >
            <CloudUpload className="h-4 w-4" aria-hidden="true" />
            {migratingGuest ? 'Syncing...' : 'Sync Guest History to Account'}
          </button>
        </div>
      )}

      {/* Recent Communication Highlight */}
      {recentThree.length > 0 && (
        <section aria-label="Recent communication messages" className="space-y-3">
          <h2 className="text-sm font-bold tracking-wide text-slate-700 uppercase">
            Most Recent Messages
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {recentThree.map((item) => {
              const { date, time } = formatDateAndTime(item.created_at);
              return (
                <div
                  key={item.id}
                  className="gt-card flex items-start justify-between gap-3 rounded-2xl border border-sky-100 bg-white p-4 shadow-xs"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="text-3xl" aria-hidden="true">
                      {item.gesture_symbol}
                    </span>
                    <div className="min-w-0">
                      <p className="text-base font-extrabold text-slate-900">
                        &ldquo;{item.recognized_message}&rdquo;
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-teal-700">
                        {item.gesture_name} • {Math.round(item.confidence_score * 100)}%
                      </p>
                      <p className="gt-text-muted mt-1 text-xs text-slate-500">
                        {date} at {time}
                        {item.sync_status === 'pending' && ' • Queued for sync'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!speechSupported}
                    onClick={() => {
                      unlockMobileSpeech();
                      speak(item.recognized_message, { unmuteIfMuted: true });
                    }}
                    aria-label={`Speak ${item.recognized_message}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-sky-50 text-sky-700 hover:bg-sky-100 disabled:opacity-45"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search, Filter & Clear Controls */}
      <div className="gt-card flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="history-search" className="sr-only">
              Search communication history
            </label>
            <input
              id="history-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recognized messages or gesture names..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="history-gesture-filter" className="sr-only">
              Filter by gesture
            </label>
            <select
              id="history-gesture-filter"
              value={gestureFilter}
              onChange={(e) =>
                setGestureFilter(e.target.value as 'all' | GestureId)
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800 sm:w-56"
            >
              <option value="all">All Gestures</option>
              {gestures
                .filter((g) => g.recognitionMethod !== 'experimental')
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.symbol} {g.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear All History
          </button>
        )}
      </div>

      {/* History List or Empty State */}
      {loading ? (
        <div className="gt-card rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          Loading communication history...
        </div>
      ) : records.length === 0 ? (
        <div className="gt-card rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
            <HistoryIcon className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">
            No communication history yet
          </h2>
          <p className="gt-text-muted mx-auto mt-2 max-w-md text-sm text-slate-600">
            When AI GestureTalk confirms your hand gestures in Live Communication, each
            message is saved here automatically for quick replay.
          </p>
          <Link
            to="/live"
            className="gt-btn-primary mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-sky-700 px-6 py-3 text-sm font-bold text-white hover:bg-sky-800"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            Start Live Communication
          </Link>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="gt-card rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-lg font-bold text-slate-900">No matching records</h2>
          <p className="gt-text-muted mt-1 text-sm text-slate-600">
            Adjust your search or gesture filter to view saved communication records.
          </p>
        </div>
      ) : (
        <div className="gt-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <ul className="divide-y divide-slate-200">
            {filteredRecords.map((item) => {
              const { date, time } = formatDateAndTime(item.created_at);
              return (
                <li
                  key={item.id}
                  className="flex flex-col justify-between gap-3.5 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex items-start gap-3.5 sm:gap-4">
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-2xl"
                      aria-hidden="true"
                    >
                      {item.gesture_symbol}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-base font-extrabold text-slate-900 sm:text-lg">
                        &ldquo;{item.recognized_message}&rdquo;
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="font-bold text-sky-800">
                          {item.gesture_name}
                        </span>
                        <span className="font-semibold text-teal-700">
                          {Math.round(item.confidence_score * 100)}% confidence
                        </span>
                        <span>{date}</span>
                        <span>{time}</span>
                        {item.sync_status === 'pending' && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                            Queued for sync
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                    <button
                      type="button"
                      disabled={!speechSupported}
                      onClick={() => {
                        unlockMobileSpeech();
                        speak(item.recognized_message, { unmuteIfMuted: true });
                      }}
                      aria-label={`Speak ${item.recognized_message}`}
                      className="gt-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-sky-50 disabled:opacity-45"
                    >
                      <Volume2 className="h-4 w-4 text-sky-700" aria-hidden="true" />
                      Speak
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteOne(item.id)}
                      aria-label={`Delete message ${item.recognized_message}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="clear-confirm-title"
          aria-describedby="clear-confirm-desc"
        >
          <div className="gt-card gt-safe-bottom w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl">
            <h2
              id="clear-confirm-title"
              className="text-lg font-extrabold text-slate-900"
            >
              Clear All Communication History?
            </h2>
            <p id="clear-confirm-desc" className="gt-text-muted mt-2 text-sm text-slate-600">
              This will permanently remove all {records.length} saved message
              {records.length === 1 ? '' : 's'} from your{' '}
              {user ? 'Supabase account' : 'browser local storage'}. This action cannot
              be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="gt-btn-secondary min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                className="min-h-[44px] rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white hover:bg-rose-800"
              >
                Yes, Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
