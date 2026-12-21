import { useEffect, useRef, useState } from 'react';
import { Accessibility, Check, Eye, RotateCcw, Sparkles, Type } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

export function AccessibilityMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    settings,
    toggleHighContrast,
    toggleLargeText,
    toggleReducedMotion,
    resetSettings,
  } = useAccessibility();

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activeCount =
    Number(settings.highContrast) +
    Number(settings.largeText) +
    Number(settings.reducedMotion);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Accessibility display options"
        className="gt-btn-secondary inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:border-sky-300 hover:bg-sky-50"
      >
        <Accessibility className="h-4 w-4 text-sky-700" aria-hidden="true" />
        <span className="hidden sm:inline">Accessibility</span>
        {activeCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-700 px-1.5 text-xs font-semibold text-white">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Accessibility Settings"
          className="gt-card absolute right-0 z-50 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Accessibility Options</h2>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={resetSettings}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              role="switch"
              aria-checked={settings.highContrast}
              onClick={toggleHighContrast}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left transition hover:bg-slate-50"
            >
              <span className="flex items-center gap-2.5">
                <Eye className="h-4 w-4 text-sky-700" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    High Contrast
                  </span>
                  <span className="gt-text-muted block text-xs text-slate-500">
                    Stronger borders & dark ink
                  </span>
                </span>
              </span>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                  settings.highContrast
                    ? 'border-sky-700 bg-sky-700 text-white'
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.largeText}
              onClick={toggleLargeText}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left transition hover:bg-slate-50"
            >
              <span className="flex items-center gap-2.5">
                <Type className="h-4 w-4 text-sky-700" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Large Text
                  </span>
                  <span className="gt-text-muted block text-xs text-slate-500">
                    Increase text size across app
                  </span>
                </span>
              </span>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                  settings.largeText
                    ? 'border-sky-700 bg-sky-700 text-white'
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.reducedMotion}
              onClick={toggleReducedMotion}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left transition hover:bg-slate-50"
            >
              <span className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-sky-700" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Reduced Motion
                  </span>
                  <span className="gt-text-muted block text-xs text-slate-500">
                    Minimize animations & transitions
                  </span>
                </span>
              </span>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                  settings.reducedMotion
                    ? 'border-sky-700 bg-sky-700 text-white'
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
