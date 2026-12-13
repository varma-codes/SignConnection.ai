import { useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  Hand,
  Info,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { GESTURES, GESTURE_CATEGORIES } from '../data/gestures';
import { useSpeech } from '../context/SpeechContext';
import { GestureIllustration } from '../components/GestureIllustration';
import { PracticeModal } from '../components/PracticeModal';
import type { GestureCategory, GestureDefinition } from '../types/gesture';

export function GestureLibraryPage() {
  const { speak, isSupported: speechSupported } = useSpeech();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GestureCategory>(
    'all',
  );
  const [detailGesture, setDetailGesture] = useState<GestureDefinition | null>(null);
  const [practiceGesture, setPracticeGesture] = useState<GestureDefinition | null>(
    null,
  );

  const filteredGestures = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return GESTURES.filter((gesture) => {
      if (selectedCategory !== 'all' && gesture.category !== selectedCategory) {
        return false;
      }
      if (!query) return true;
      return (
        gesture.name.toLowerCase().includes(query) ||
        gesture.meaning.toLowerCase().includes(query) ||
        gesture.message.toLowerCase().includes(query) ||
        gesture.howToPerform.some((step) => step.toLowerCase().includes(query)) ||
        gesture.recognitionTips.some((tip) => tip.toLowerCase().includes(query))
      );
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Gesture Guide
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Gesture Library
          </h1>
          <p className="gt-text-muted mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Explore all 8 predefined communication gestures, read recognition tips, hear
            example phrases, and test any gesture live in Practice Mode before starting a
            conversation.
          </p>
        </div>
      </div>

      {/* Clear Explainer: Stop (Open Palm) vs Hello (Raised Hand Wave) */}
      <section
        aria-label="Distinguishing Stop and Hello gestures"
        className="gt-card rounded-3xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-teal-50 p-6 shadow-xs"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-sky-800 uppercase">
              <Sparkles className="h-4 w-4 text-teal-600" aria-hidden="true" />
              Important Distinction
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              How AI GestureTalk Distinguishes &ldquo;Stop / Wait&rdquo; vs. &ldquo;Hello&rdquo;
            </h2>
            <p className="gt-text-muted max-w-2xl text-sm text-slate-600">
              Both gestures use an open hand (✋), so our AI checks hand movement over time
              to ensure they never trigger at the same time:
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
                  Hold your open hand <strong>completely still</strong> for ~0.5s →{' '}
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

      {/* Search and Category Filters */}
      <div className="gt-card flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:flex-row md:items-center md:justify-between">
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
            placeholder="Search by gesture name, meaning, or message (e.g., Hello, thank you, call)..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white"
          />
        </div>

        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter gestures by category"
        >
          {GESTURE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={active}
                className={`min-h-[42px] rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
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

      {/* Gesture Cards Grid */}
      {filteredGestures.length === 0 ? (
        <div className="gt-card rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Hand className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            No matching gestures found
          </h2>
          <p className="gt-text-muted mt-1 text-sm text-slate-600">
            Try clearing your search filter to view all 8 gestures.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="mt-4 min-h-[44px] rounded-xl bg-sky-700 px-5 py-2 text-sm font-bold text-white hover:bg-sky-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {filteredGestures.map((gesture) => (
            <article
              key={gesture.id}
              className="gt-card flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-sky-300 hover:shadow-md"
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
                    <span className="text-2xl" aria-hidden="true">
                      {gesture.symbol}
                    </span>
                  </div>
                </div>

                <div className="my-4 flex justify-center">
                  <GestureIllustration gestureId={gesture.id} className="h-32 w-32" />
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

                <div className="mt-4 space-y-2 text-xs text-slate-600">
                  <div>
                    <span className="font-bold text-slate-800">How to perform: </span>
                    <span className="gt-text-muted">{gesture.howToPerform[0]}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800">Tip: </span>
                    <span className="gt-text-muted">{gesture.recognitionTips[0]}</span>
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
                  onClick={() => setPracticeGesture(gesture)}
                  className="gt-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-3 py-2 text-xs font-bold text-white hover:bg-sky-800"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Practice
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Gesture Detail View Modal */}
      {detailGesture && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
        >
          <div className="gt-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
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
                <GestureIllustration gestureId={detailGesture.id} className="h-32 w-32" />
                <span className="mt-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-700 shadow-2xs">
                  Threshold: {Math.round(detailGesture.confidenceThreshold * 100)}%
                </span>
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
                      onClick={() =>
                        speak(detailGesture.message, { unmuteIfMuted: true })
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-xs font-bold text-sky-700 shadow-2xs hover:bg-sky-100 disabled:opacity-50"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hear Message
                    </button>
                  </div>
                  <p className="mt-1.5 text-lg font-extrabold text-slate-900">
                    &ldquo;{detailGesture.message}&rdquo;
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
                      AI Rule: {detailGesture.recognitionLogicSummary}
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
                Practice This Gesture
              </button>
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
