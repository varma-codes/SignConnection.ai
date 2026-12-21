import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  Clock,
  Hand,
  Info,
  Search,
  Settings2,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildGestureCategories,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  getCategoryCounts,
} from '../data/gestures';
import {
  getAllGestures,
  getFavoriteGestureIds,
  getRecentlyUsedGestureIds,
  REGISTRY_UPDATED_EVENT,
  toggleFavoriteGesture,
} from '../services/gestureRegistry';
import { useSpeech } from '../context/SpeechContext';
import { GestureIllustration } from '../components/GestureIllustration';
import { PracticeModal } from '../components/PracticeModal';
import type { GestureCategory, GestureDefinition, GestureId } from '../types/gesture';

type LibraryModeFilter = 'all' | 'static' | 'dynamic' | 'favorites' | 'recent' | 'proposed';

export function GestureLibraryPage() {
  const { speak, unlockMobileSpeech, isSupported: speechSupported } = useSpeech();

  const [allGestures, setAllGestures] = useState<GestureDefinition[]>(() =>
    getAllGestures(),
  );
  const [favoriteIds, setFavoriteIds] = useState<GestureId[]>(() =>
    getFavoriteGestureIds(),
  );
  const [recentIds, setRecentIds] = useState<GestureId[]>(() =>
    getRecentlyUsedGestureIds(),
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GestureCategory>(
    'all',
  );
  const [modeFilter, setModeFilter] = useState<LibraryModeFilter>('all');
  const [detailGesture, setDetailGesture] = useState<GestureDefinition | null>(null);
  const [practiceGesture, setPracticeGesture] = useState<GestureDefinition | null>(
    null,
  );

  const syncFromRegistry = useCallback(() => {
    setAllGestures(getAllGestures());
    setFavoriteIds(getFavoriteGestureIds());
    setRecentIds(getRecentlyUsedGestureIds());
  }, []);

  useEffect(() => {
    window.addEventListener(REGISTRY_UPDATED_EVENT, syncFromRegistry);
    return () =>
      window.removeEventListener(REGISTRY_UPDATED_EVENT, syncFromRegistry);
  }, [syncFromRegistry]);

  const activeGestures = useMemo(
    () =>
      allGestures.filter(
        (g) => g.active && g.testingStatus === 'verified',
      ),
    [allGestures],
  );

  const proposedGestures = useMemo(
    () => allGestures.filter((g) => !g.active || g.testingStatus !== 'verified'),
    [allGestures],
  );

  const categoryCounts = useMemo(
    () => getCategoryCounts(activeGestures),
    [activeGestures],
  );

  const categories = useMemo(
    () => buildGestureCategories(activeGestures),
    [activeGestures],
  );

  const recentGestures = useMemo(
    () =>
      recentIds
        .map((id) => activeGestures.find((g) => g.id === id))
        .filter((g): g is GestureDefinition => Boolean(g)),
    [activeGestures, recentIds],
  );

  const filteredGestures = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const basePool =
      modeFilter === 'proposed' ? proposedGestures : activeGestures;

    return basePool.filter((gesture) => {
      if (selectedCategory !== 'all' && gesture.category !== selectedCategory) {
        return false;
      }
      if (modeFilter === 'static' && gesture.isDynamic) return false;
      if (modeFilter === 'dynamic' && !gesture.isDynamic) return false;
      if (modeFilter === 'favorites' && !favoriteIds.includes(gesture.id)) {
        return false;
      }
      if (modeFilter === 'recent' && !recentIds.includes(gesture.id)) {
        return false;
      }
      if (!query) return true;
      return (
        gesture.name.toLowerCase().includes(query) ||
        gesture.shortName.toLowerCase().includes(query) ||
        gesture.meaning.toLowerCase().includes(query) ||
        gesture.message.toLowerCase().includes(query) ||
        gesture.exampleSentence.toLowerCase().includes(query) ||
        gesture.beginnerInstructions.toLowerCase().includes(query) ||
        gesture.howToPerform.some((step) => step.toLowerCase().includes(query)) ||
        gesture.recognitionTips.some((tip) => tip.toLowerCase().includes(query))
      );
    });
  }, [
    activeGestures,
    favoriteIds,
    modeFilter,
    proposedGestures,
    recentIds,
    searchQuery,
    selectedCategory,
  ]);

  const handleToggleFavorite = (id: GestureId) => {
    const updated = toggleFavoriteGesture(id);
    setFavoriteIds(updated);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header & Dynamic Counts Summary */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Gesture Guide • {activeGestures.length} Verified Gestures
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Gesture Library
          </h1>
          <p className="gt-text-muted mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Explore all {activeGestures.length} tested and active communication gestures
            across {CATEGORY_ORDER.length} everyday categories, mark favorites, and test
            any pose live on camera.
          </p>
        </div>

        <Link
          to="/admin"
          className="gt-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-100"
        >
          <Settings2 className="h-4 w-4 text-sky-700" aria-hidden="true" />
          Manage &amp; Validate Gestures
        </Link>
      </div>

      {/* Live Computed Category Summary Bar */}
      <section
        aria-label="Active gesture counts by category"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
      >
        <div className="gt-card rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5">
          <span className="block text-xs font-bold text-sky-800 uppercase">
            Total Supported
          </span>
          <span className="mt-1 block text-2xl font-extrabold text-slate-900">
            {activeGestures.length}
          </span>
          <span className="text-[11px] font-medium text-slate-600">
            +{proposedGestures.length} proposed (inactive)
          </span>
        </div>

        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setModeFilter('all');
              setSelectedCategory(cat);
            }}
            className={`gt-card rounded-2xl border p-3.5 text-left transition ${
              selectedCategory === cat && modeFilter !== 'proposed'
                ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200'
                : 'border-slate-200 bg-white hover:border-sky-300'
            }`}
          >
            <span className="block truncate text-xs font-bold text-slate-600">
              {CATEGORY_LABELS[cat]}
            </span>
            <span className="mt-1 block text-2xl font-extrabold text-slate-900">
              {categoryCounts[cat]}
            </span>
            <span className="text-[11px] font-medium text-teal-700">
              Active &amp; tested
            </span>
          </button>
        ))}
      </section>

      {/* Clear Explainer: Stop (Open Palm) vs Hello (Raised Hand Wave) */}
      <section
        aria-label="Distinguishing Stop and Hello gestures"
        className="gt-card rounded-3xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-teal-50 p-6 shadow-xs"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-sky-800 uppercase">
              <Sparkles className="h-4 w-4 text-teal-600" aria-hidden="true" />
              Disambiguation &amp; Motion Separation
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              How AI GestureTalk Distinguishes &ldquo;Stop / Wait&rdquo; vs. &ldquo;Hello&rdquo;
            </h2>
            <p className="gt-text-muted max-w-2xl text-sm text-slate-600">
              Similar hand shapes are cleanly separated using movement trajectories, palm
              orientation, and thumb clearance so conflicting messages never fire together:
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="gt-surface-soft flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
              <span className="text-3xl" aria-hidden="true">
                ✋
              </span>
              <div>
                <p className="text-sm font-extrabold text-slate-900">
                  OPEN PALM = Stop / Wait
                </p>
                <p className="text-xs text-slate-700">
                  Hold your open hand <strong>completely still</strong> →{' '}
                  <em>&ldquo;Please stop or wait.&rdquo;</em>
                </p>
              </div>
            </div>

            <div className="gt-surface-soft flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-3">
              <span className="text-3xl" aria-hidden="true">
                ✋
              </span>
              <div>
                <p className="text-sm font-extrabold text-slate-900">
                  RAISED HAND = Hello
                </p>
                <p className="text-xs text-slate-700">
                  <strong>Wave side to side</strong> deliberately →{' '}
                  <em>&ldquo;Hello!&rdquo;</em>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Used Strip */}
      {recentGestures.length > 0 && (
        <section
          aria-label="Recently used gestures"
          className="gt-card rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
            <Clock className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            Recently Used in Live Communication
          </div>
          <div className="flex flex-wrap gap-2">
            {recentGestures.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setDetailGesture(g)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-sky-300 hover:bg-sky-50"
              >
                <span aria-hidden="true">{g.symbol}</span>
                <span>{g.shortName}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search, Category Tabs, and Secondary Mode Filters */}
      <div className="gt-card space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="gesture-search" className="sr-only">
              Search gestures
            </label>
            <input
              id="gesture-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by gesture name, meaning, or message (e.g., water, help, emergency, call)..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white"
            />
          </div>

          <div
            className="gt-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible"
            role="group"
            aria-label="Filter by recognition type or status"
          >
            {(
              [
                { id: 'all', label: 'All Active' },
                { id: 'static', label: 'Static Pose' },
                { id: 'dynamic', label: 'Dynamic Motion' },
                { id: 'favorites', label: `Favorites (${favoriteIds.length})` },
                { id: 'recent', label: `Recent (${recentGestures.length})` },
                {
                  id: 'proposed',
                  label: `Not Yet Supported (${proposedGestures.length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeFilter(opt.id)}
                aria-pressed={modeFilter === opt.id}
                className={`min-h-[42px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  modeFilter === opt.id
                    ? opt.id === 'proposed'
                      ? 'bg-amber-700 text-white'
                      : 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className="gt-no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-3 pb-1 sm:flex-wrap sm:overflow-visible"
          role="group"
          aria-label="Filter gestures by category"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={active}
                className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                  active
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notice if viewing Proposed / Not Yet Supported */}
      {modeFilter === 'proposed' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Proposed / Not Yet Supported Gestures:</strong> These gestures are
          cataloged for future multi-hand or multi-modal expansion (or intentionally
          disabled due to conflict audit) and are <strong>inactive</strong> in Live
          Communication until validated.
        </div>
      )}

      {/* Gesture Cards Grid */}
      {filteredGestures.length === 0 ? (
        <div className="gt-card rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Hand className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            No matching gestures found
          </h2>
          <p className="gt-text-muted mt-1 text-sm text-slate-600">
            Try clearing your filters to view all {activeGestures.length} verified gestures.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setModeFilter('all');
            }}
            className="mt-4 min-h-[44px] rounded-xl bg-sky-700 px-5 py-2 text-sm font-bold text-white hover:bg-sky-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {filteredGestures.map((gesture) => {
            const isFav = favoriteIds.includes(gesture.id);
            const isInactive = !gesture.active || gesture.testingStatus !== 'verified';
            return (
              <article
                key={gesture.id}
                className={`gt-card flex flex-col justify-between rounded-3xl border bg-white p-5 shadow-xs transition hover:shadow-md ${
                  isInactive
                    ? 'border-amber-200 bg-amber-50/20'
                    : 'border-slate-200 hover:border-sky-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {gesture.categoryLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {gesture.isDynamic && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                          Motion
                        </span>
                      )}
                      {isInactive && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                          Not Active
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(gesture.id)}
                        aria-label={
                          isFav
                            ? `Remove ${gesture.name} from favorites`
                            : `Add ${gesture.name} to favorites`
                        }
                        aria-pressed={isFav}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-amber-500"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            isFav ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      <span className="text-2xl" aria-hidden="true">
                        {gesture.symbol}
                      </span>
                    </div>
                  </div>

                  <div className="my-4 flex justify-center">
                    <GestureIllustration
                      gestureId={gesture.id}
                      illustrationId={gesture.illustrationId}
                      customIllustrationUrl={gesture.customIllustrationUrl}
                      symbol={gesture.symbol}
                      className="h-32 w-32"
                    />
                  </div>

                  <h2 className="text-lg font-extrabold text-slate-900">
                    {gesture.name}
                  </h2>
                  <p className="mt-0.5 text-sm font-bold text-teal-700">
                    Meaning: {gesture.meaning}
                  </p>

                  <div className="mt-3 rounded-2xl border border-sky-100 bg-sky-50/70 px-3.5 py-2.5">
                    <span className="block text-[11px] font-bold tracking-wide text-sky-800 uppercase">
                      Spoken Message
                    </span>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      &ldquo;{gesture.message}&rdquo;
                    </p>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <div>
                      <span className="font-bold text-slate-800">Beginner guide: </span>
                      <span className="gt-text-muted">{gesture.beginnerInstructions}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-800">Example: </span>
                      <span className="gt-text-muted italic">
                        &ldquo;{gesture.exampleSentence}&rdquo;
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setDetailGesture(gesture)}
                    className="gt-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Info className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    Details
                  </button>
                  <button
                    type="button"
                    disabled={gesture.recognitionMethod === 'experimental'}
                    onClick={() => setPracticeGesture(gesture)}
                    className="gt-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-3 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Practice
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Gesture Detail View Modal */}
      {detailGesture && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
        >
          <div className="gt-card gt-safe-bottom max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-4xl" aria-hidden="true">
                  {detailGesture.symbol}
                </span>
                <div>
                  <h2
                    id="detail-modal-title"
                    className="text-xl font-extrabold text-slate-900"
                  >
                    {detailGesture.name}
                  </h2>
                  <p className="text-sm font-semibold text-teal-700">
                    {detailGesture.meaning} • {detailGesture.categoryLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailGesture(null)}
                aria-label="Close gesture details"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid gap-6 sm:grid-cols-3">
              <div className="gt-surface-soft flex flex-col items-center justify-center rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-center">
                <GestureIllustration
                  gestureId={detailGesture.id}
                  illustrationId={detailGesture.illustrationId}
                  customIllustrationUrl={detailGesture.customIllustrationUrl}
                  symbol={detailGesture.symbol}
                  className="h-32 w-32"
                />
                <span className="mt-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-700 shadow-2xs">
                  Threshold: {Math.round(detailGesture.confidenceThreshold * 100)}%
                </span>
                <span className="mt-1.5 text-[11px] font-semibold text-slate-600">
                  Hold: {detailGesture.stabilityDurationMs}ms • Cooldown:{' '}
                  {detailGesture.cooldownMs}ms
                </span>
                {detailGesture.testSummary && (
                  <span className="mt-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    Eval Accuracy: {Math.round(detailGesture.testSummary.accuracy * 100)}%
                  </span>
                )}
              </div>

              <div className="space-y-4 sm:col-span-2">
                <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-sky-800 uppercase">
                      English Communication Message
                    </span>
                    <button
                      type="button"
                      disabled={!speechSupported}
                      onClick={() => {
                        unlockMobileSpeech();
                        speak(detailGesture.message, { unmuteIfMuted: true });
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-sky-700 shadow-2xs hover:bg-sky-100 disabled:opacity-50"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hear Message
                    </button>
                  </div>
                  <p className="mt-1.5 text-lg font-extrabold text-slate-900">
                    &ldquo;{detailGesture.message}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-slate-600 italic">
                    Example: &ldquo;{detailGesture.exampleSentence}&rdquo;
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Step-by-Step Instructions
                  </h3>
                  <ol className="gt-text-muted mt-1.5 list-decimal space-y-1 pl-4 text-sm text-slate-600">
                    {detailGesture.howToPerform.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Recognition Tips &amp; AI Rule
                  </h3>
                  <ul className="gt-text-muted mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-600">
                    {detailGesture.recognitionTips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                    <li className="font-medium text-slate-700">
                      Method: {detailGesture.recognitionMethod} —{' '}
                      {detailGesture.recognitionLogicSummary}
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setDetailGesture(null)}
                className="gt-btn-secondary min-h-[44px] rounded-xl border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
              {detailGesture.recognitionMethod !== 'experimental' && (
                <button
                  type="button"
                  onClick={() => {
                    const chosen = detailGesture;
                    setDetailGesture(null);
                    setPracticeGesture(chosen);
                  }}
                  className="gt-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-700 px-5 py-2 text-sm font-bold text-white hover:bg-sky-800"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Try on Camera
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Practice Mode Modal */}
      <PracticeModal
        gesture={practiceGesture}
        onClose={() => setPracticeGesture(null)}
      />
    </div>
  );
}
