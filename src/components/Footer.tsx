import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, Volume2 } from 'lucide-react';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white pb-20 lg:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="space-y-3">
            <Logo size="sm" showTagline />
            <p className="gt-text-muted max-w-sm text-sm text-slate-600">
              Assistive hand-gesture communication platform converting predefined gestures
              into clear English text, visual symbols, and natural spoken voice directly in
              your browser.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
              Navigation
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/" className="text-slate-600 hover:text-sky-700">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/live" className="text-slate-600 hover:text-sky-700">
                  Live Communication
                </Link>
              </li>
              <li>
                <Link to="/gestures" className="text-slate-600 hover:text-sky-700">
                  Gesture Library
                </Link>
              </li>
              <li>
                <Link to="/history" className="text-slate-600 hover:text-sky-700">
                  Communication History
                </Link>
              </li>
              <li>
                <Link to="/admin" className="text-slate-600 hover:text-sky-700">
                  Manage Gestures
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-slate-600 hover:text-sky-700">
                  About &amp; Privacy
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold tracking-wide text-slate-900 uppercase">
              Privacy &amp; Accessibility First
            </h2>
            <ul className="gt-text-muted space-y-2 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>Camera frames stay 100% on your device. Never recorded or uploaded.</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                <span>Works immediately in Guest Mode without mandatory registration.</span>
              </li>
              <li className="flex items-start gap-2">
                <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                <span>Built for high contrast, keyboard navigation, and mobile touchscreens.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            AI GestureTalk — Application-defined assistive communication shortcuts (English).
          </p>
          <p>On-device MediaPipe Hand Landmarker + Browser Web Speech API</p>
        </div>
      </div>
    </footer>
  );
}
