import { Link } from 'react-router-dom';
import {
  Camera,
  Cpu,
  Database,
  EyeOff,
  HelpCircle,
  Lock,
  ShieldCheck,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { getActiveGestures } from '../services/gestureRegistry';

export function AboutPrivacyPage() {
  const activeCount = getActiveGestures().length;
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-bold text-teal-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Privacy, Architecture &amp; Accessibility
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          About AI GestureTalk &amp; Privacy Commitment
        </h1>
        <p className="gt-text-muted max-w-3xl text-base leading-relaxed text-slate-600">
          AI GestureTalk is an assistive communication platform designed to give people
          who cannot speak a fast, dignified, and private way to express everyday
          messages using simple hand gestures.
        </p>
      </header>

      {/* Core Privacy Guarantees */}
      <section aria-labelledby="privacy-guarantees-heading" className="space-y-4">
        <h2
          id="privacy-guarantees-heading"
          className="text-2xl font-extrabold text-slate-900"
        >
          Camera &amp; Data Privacy Guarantees
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="gt-card rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Zero Video Recording or Uploads
            </h3>
            <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
              Video frames from your camera are analyzed ephemerally inside your browser
              memory using MediaPipe Hand Landmarker WebAssembly. No raw frames, photos,
              or video streams are ever saved to disk or transmitted to any server.
            </p>
          </div>

          <div className="gt-card rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Explicit Permission &amp; Immediate Track Release
            </h3>
            <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
              The camera is never accessed on informational pages. On Live Communication
              or Practice Mode, explicit browser camera consent is required, a clear
              camera-active badge stays visible, and all media tracks are released
              immediately when you stop the camera or navigate away.
            </p>
          </div>

          <div className="gt-card rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Database className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Guest Mode by Default + Row-Level Security
            </h3>
            <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
              Use AI GestureTalk immediately without registering. In Guest Mode,
              recognized text logs stay in your browser&apos;s local storage. When optional
              Supabase sync is configured and you sign in, PostgreSQL Row Level Security
              (RLS) ensures only your authenticated account can read, insert, or delete
              your text history.
            </p>
          </div>

          <div className="gt-card rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Full Control Over Your History
            </h3>
            <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
              Only recognized gesture metadata (gesture ID, symbol, English message,
              confidence score, and timestamp) is logged—never biometric landmark
              templates or images. You can delete individual items or clear all history
              at any time.
            </p>
          </div>
        </div>
      </section>

      {/* How the Computer Vision & Voice Engine Works */}
      <section className="gt-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3">
          <Cpu className="h-6 w-6 text-sky-700" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            How Local AI Recognition Works
          </h2>
        </div>

        <ol className="gt-text-muted mt-5 space-y-3 text-sm leading-relaxed text-slate-600">
          <li>
            <strong className="text-slate-900">1. 21-Point Landmark Extraction:</strong>{' '}
            MediaPipe Hand Landmarker locates 21 3D hand joints (wrist, knuckles, finger
            segments, and fingertips) on each video frame inside WebAssembly.
          </li>
          <li>
            <strong className="text-slate-900">
              2. Aspect &amp; Distance Normalization:
            </strong>{' '}
            Coordinates are centered on the wrist, corrected for camera aspect ratio, and
            scaled by palm size so recognition works consistently across desktop webcams
            and portrait smartphone cameras.
          </li>
          <li>
            <strong className="text-slate-900">
              3. Finger Angles &amp; Temporal Motion:
            </strong>{' '}
            Joint angles, tip distances, and thumb vertical direction classify static
            poses, while a rolling temporal buffer distinguishes a stationary Open Palm
            (<em>Stop / Wait</em>) from a lateral wave (<em>Hello!</em>).
          </li>
          <li>
            <strong className="text-slate-900">
              4. Multi-Frame Stability &amp; Cooldown:
            </strong>{' '}
            Gestures must remain confident across consecutive frames before confirming,
            preventing accidental speech from mid-motion hand movements or uncertain poses.
          </li>
        </ol>
      </section>

      {/* Device & Browser Compatibility + Known Limitations */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="gt-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-sky-700" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Supported Devices &amp; Browsers
            </h2>
          </div>
          <ul className="gt-text-muted mt-4 space-y-2.5 text-sm text-slate-600">
            <li>• Android phones &amp; tablets (Chrome / Edge / Samsung Internet)</li>
            <li>• iPhones &amp; iPads (Safari 15+ over HTTPS with inline video playback)</li>
            <li>• Laptops &amp; Desktop computers (Chrome, Edge, Safari, Firefox)</li>
            <li>• Front &amp; rear camera switching when multiple cameras are available</li>
            <li>
              • Built-in <Volume2 className="inline h-4 w-4 text-teal-700" /> English
              Web Speech voices (falls back cleanly to text-only if unavailable)
            </li>
          </ul>
        </section>

        <section className="gt-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Important Scope &amp; Known Limitations
            </h2>
          </div>
          <ul className="gt-text-muted mt-4 space-y-2.5 text-sm text-slate-600">
            <li>
              • Designed around <strong>{activeCount} verified application-defined gestures</strong>{' '}
              (static &amp; dynamic), not full ASL/BSL sign language translation.
            </li>
            <li>
              • Requires showing <strong>one hand clearly</strong> inside the camera frame
              with reasonable ambient lighting.
            </li>
            <li>
              • Very dim lighting, strong backlighting, or severe motion blur can lower
              landmark detection confidence.
            </li>
            <li>
              • Extreme depth foreshortening (pointing a finger straight into the camera
              lens) reduces 2D visibility of finger joints.
            </li>
          </ul>
        </section>
      </div>

      {/* Bottom CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-sky-200 bg-sky-50 p-6">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Ready to try AI GestureTalk?
          </h2>
          <p className="gt-text-muted text-sm text-slate-600">
            Practice each gesture first or jump straight into Live Communication.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/gestures"
            className="gt-btn-secondary inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-100"
          >
            Browse Gesture Library
          </Link>
          <Link
            to="/live"
            className="gt-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-800"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            Open Live Communication
          </Link>
        </div>
      </div>
    </div>
  );
}
