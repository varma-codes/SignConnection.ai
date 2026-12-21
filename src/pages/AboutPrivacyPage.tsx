import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  EyeOff,
  HelpCircle,
  Lock,
  ShieldCheck,
  Smartphone,
  Volume2,
  XCircle,
} from 'lucide-react';
import { getActiveGestures } from '../services/gestureRegistry';
import { getBrowserCapabilities } from '../services/deviceCapabilities';
import { useSync } from '../context/SyncContext';

export function AboutPrivacyPage() {
  const activeCount = getActiveGestures().length;
  const caps = getBrowserCapabilities();
  const { isOnline } = useSync();

  const capabilityItems = [
    {
      label: 'HTTPS / Secure Context',
      supported: caps.isSecureContext,
      note: caps.isSecureContext
        ? 'Required for mobile & desktop camera access'
        : 'Open via HTTPS or localhost for camera support',
    },
    {
      label: 'Live Camera (MediaDevices)',
      supported: caps.cameraSupported,
      note: caps.cameraSupported
        ? 'Local browser camera access available'
        : 'Camera API unavailable in current environment',
    },
    {
      label: 'Text-to-Speech (Web Speech)',
      supported: caps.speechSupported,
      note: caps.speechSupported
        ? 'English voice synthesis available'
        : 'Text & symbol output still work normally',
    },
    {
      label: 'Vibration Feedback (Haptics)',
      supported: caps.vibrationSupported,
      note: caps.vibrationSupported
        ? 'Tactile confirmation enabled on supported mobile browsers'
        : 'Not supported by this browser (e.g. desktop / iOS Safari)',
    },
    {
      label: 'Fullscreen / Expanded Mode',
      supported: caps.fullscreenSupported,
      note: caps.fullscreenSupported
        ? 'Fullscreen API available'
        : 'Uses responsive expanded viewport fallback',
    },
    {
      label: 'PWA & Static Asset Caching',
      supported: caps.serviceWorkerSupported,
      note: caps.serviceWorkerSupported
        ? 'Supports home-screen app launch without caching private history or video'
        : 'Standard browser tab mode',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-6 sm:py-8 lg:px-8">
      {/* Header */}
      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-bold text-teal-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Privacy, Architecture &amp; Accessibility
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          About AI GestureTalk &amp; Privacy Commitment
        </h1>
        <p className="gt-text-muted max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          AI GestureTalk is a mobile-first assistive communication website designed to
          give people who cannot speak a fast, dignified, and private way to express
          everyday messages using hand gestures on phones, tablets, and computers.
        </p>
      </header>

      {/* Core Privacy Guarantees */}
      <section aria-labelledby="privacy-guarantees-heading" className="space-y-4">
        <h2
          id="privacy-guarantees-heading"
          className="text-xl font-extrabold text-slate-900 sm:text-2xl"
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
              One Shared Website Backend + Row-Level Security
            </h3>
            <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
              Use AI GestureTalk immediately in Guest Mode, or sign in across mobile and
              desktop browsers using the same shared Supabase backend. PostgreSQL Row Level
              Security (RLS) ensures only your authenticated account can read or modify your
              communication history, preferences, and custom gestures.
            </p>
          </div>

          <div className="gt-card rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Resilient Sync &amp; Full History Control
            </h3>
            <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
              Internet connectivity is required for cloud account sync. If connectivity
              drops temporarily, local gesture recognition continues and unsynced entries
              queue safely with deduplicated UUID retries. You can delete individual items
              or clear all history at any time.
            </p>
          </div>
        </div>
      </section>

      {/* Live Browser & Device Capabilities Check */}
      <section className="gt-card rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-sky-700" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              Current Browser &amp; Device Capabilities
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isOnline
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {isOnline ? 'Internet Online' : 'Internet Offline'}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {capabilityItems.map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              {item.supported ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {item.label}:{' '}
                  <span
                    className={
                      item.supported ? 'text-emerald-700' : 'text-slate-600'
                    }
                  >
                    {item.supported ? 'Supported' : 'Not Supported'}
                  </span>
                </p>
                <p className="gt-text-muted mt-0.5 text-xs text-slate-600">
                  {item.note}
                </p>
              </div>
            </div>
          ))}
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
