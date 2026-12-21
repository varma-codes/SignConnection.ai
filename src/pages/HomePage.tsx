import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  History,
  Lock,
  Smartphone,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  getCategoryCounts,
} from '../data/gestures';
import { getActiveGestures } from '../services/gestureRegistry';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  GestureIllustration,
  HeroGestureIllustration,
} from '../components/GestureIllustration';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Allow Camera Access',
    description:
      'Open Live Communication and grant camera permission. Video frames stay strictly in your browser memory.',
    icon: Camera,
  },
  {
    step: '02',
    title: 'Show a Hand Gesture',
    description:
      'Perform one of our verified static or dynamic gestures—such as Thumbs Up, Open Palm, Need Water, Help Me, or a Wave—in front of the lens.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'On-Device AI Recognition',
    description:
      'MediaPipe Hand Landmarker tracks 21 3D hand points and confirms stable poses or waving motion accurately.',
    icon: Cpu,
  },
  {
    step: '04',
    title: 'Read Symbol & Hear Voice',
    description:
      'The screen displays large English text and symbol while Web Speech speaks your message aloud automatically.',
    icon: Volume2,
  },
];

const MAIN_FEATURES = [
  {
    title: 'Real-Time Local Computer Vision',
    description:
      'Runs MediaPipe Hand Landmarker directly in your browser using WebAssembly—fast, responsive, and zero cloud video uploads.',
    icon: Cpu,
  },
  {
    title: 'Instant English Voice Output',
    description:
      'Speaks confirmed messages aloud automatically with English SpeechSynthesis voices, repeat controls, and quick mute.',
    icon: Volume2,
  },
  {
    title: 'Smart Stop vs. Hello Distinction',
    description:
      'Temporal motion tracking cleanly separates a stationary Open Palm ("Please stop or wait.") from a waving Raised Hand ("Hello!").',
    icon: Sparkles,
  },
  {
    title: 'Interactive Practice Mode',
    description:
      'Learn and rehearse every gesture in the Gesture Library with real-time camera feedback before starting conversations.',
    icon: BookOpen,
  },
  {
    title: 'Communication History & Search',
    description:
      'Automatically logs recognized messages locally in Guest Mode, with optional private Supabase sync when signed in.',
    icon: History,
  },
  {
    title: 'Works Across All Devices',
    description:
      'Responsive design tailored for Android phones, iPhones, iPads, laptops, and desktop webcams with large touch targets.',
    icon: Smartphone,
  },
];

export function HomePage() {
  const activeGestures = getActiveGestures();
  const coreGestures = activeGestures.filter((g) => g.isCoreLegacy);
  const categoryCounts = getCategoryCounts(activeGestures);
  const { canPromptInstall, showIosInstallTip, triggerInstall } = usePwaInstall();

  return (
    <div className="space-y-14 pb-12 sm:space-y-20 sm:pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-sky-100 bg-gradient-to-b from-sky-50/90 via-white to-slate-50 pt-7 pb-12 sm:pt-14 sm:pb-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:gap-12 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 sm:space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-sky-800 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-teal-600" aria-hidden="true" />
              AI-Powered Assistive Communication
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
              Your Hands. Your Voice.{' '}
              <span className="bg-gradient-to-r from-sky-700 to-teal-600 bg-clip-text text-transparent">
                Your Communication.
              </span>
            </h1>

            <p className="gt-text-muted max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              AI GestureTalk empowers people who cannot speak to communicate effortlessly
              using simple, predefined hand gestures. Show a gesture to your camera and let
              on-device AI convert it into clear English text, visual symbols, and natural
              spoken voice.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link
                to="/live"
                className="gt-btn-primary inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-sky-700 px-7 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-sky-800"
              >
                <Camera className="h-5 w-5" aria-hidden="true" />
                Start Communicating
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                to="/gestures"
                className="gt-btn-secondary inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl border border-slate-300 bg-white px-7 py-3.5 text-base font-bold text-slate-800 shadow-xs transition hover:border-sky-300 hover:bg-sky-50"
              >
                <BookOpen className="h-5 w-5 text-sky-700" aria-hidden="true" />
                Explore Gestures
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-slate-600 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                No account required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                100% private camera processing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                {activeGestures.length} verified gestures ({CATEGORY_ORDER.length} categories)
              </span>
            </div>

            {(canPromptInstall || showIosInstallTip) && (
              <div className="gt-card flex flex-col gap-3 rounded-2xl border border-sky-200 bg-white/95 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Use AI GestureTalk like a mobile app
                    </p>
                    <p className="gt-text-muted text-xs text-slate-600">
                      {canPromptInstall
                        ? 'Add to your home screen for one-tap full-screen access.'
                        : 'On iPhone/iPad Safari, tap Share then "Add to Home Screen" for app-style launch.'}
                    </p>
                  </div>
                </div>
                {canPromptInstall && (
                  <button
                    type="button"
                    onClick={() => void triggerInstall()}
                    className="gt-btn-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white hover:bg-sky-800"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Install App
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <HeroGestureIllustration />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            How AI GestureTalk Works
          </h2>
          <p className="gt-text-muted mt-3 text-base text-slate-600">
            Designed for instant, reliable everyday communication in four simple steps.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="gt-card flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-extrabold text-sky-700/70">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Supported Gestures */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {activeGestures.length} Verified Communication Gestures
            </h2>
            <p className="gt-text-muted mt-2 max-w-2xl text-base text-slate-600">
              Preserving our 8 core everyday gestures while expanding into everyday
              needs, assistance, directions, and emergency communication.
            </p>
          </div>
          <Link
            to="/gestures"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-sky-700 hover:underline"
          >
            Explore All {activeGestures.length} Gestures &amp; Practice Mode
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Category breakdown pills */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {CATEGORY_ORDER.map((cat) => (
            <Link
              key={cat}
              to="/gestures"
              className="gt-card rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs transition hover:border-sky-300"
            >
              <span className="block text-xs font-bold text-slate-500">
                {CATEGORY_LABELS[cat]}
              </span>
              <span className="mt-0.5 block text-xl font-extrabold text-sky-800">
                {categoryCounts[cat]} gestures
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {coreGestures.map((g) => (
            <div
              key={g.id}
              className="gt-card flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-sky-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {g.categoryLabel}
                  </span>
                  <span className="text-2xl" aria-hidden="true">
                    {g.symbol}
                  </span>
                </div>
                <div className="my-4 flex justify-center">
                  <GestureIllustration
                    gestureId={g.id}
                    illustrationId={g.illustrationId}
                    customIllustrationUrl={g.customIllustrationUrl}
                    symbol={g.symbol}
                    className="h-24 w-24"
                  />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{g.name}</h3>
                <p className="mt-0.5 text-xs font-semibold text-teal-700">{g.meaning}</p>
                <p className="gt-text-muted mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800">
                  &ldquo;{g.message}&rdquo;
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Features */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Built for Accuracy, Comfort &amp; Independence
          </h2>
          <p className="gt-text-muted mt-3 text-base text-slate-600">
            Every detail—from temporal wave filtering to high-contrast typography—supports
            real-world assistive communication.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {MAIN_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="gt-card rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{feat.title}</h3>
                <p className="gt-text-muted mt-2 text-sm leading-relaxed text-slate-600">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Privacy Promise Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="gt-card rounded-3xl border border-sky-200 bg-gradient-to-r from-sky-900 to-teal-900 p-8 text-white shadow-lg sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-200">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Privacy-by-Design Architecture
              </div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                Your Camera Feed Never Leaves Your Device
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-sky-100 sm:text-base">
                AI GestureTalk requests explicit camera permission, runs hand landmark
                detection strictly in your browser&apos;s local memory, and immediately
                releases the camera when you stop or leave the page. Zero video frames or
                photos are ever recorded or sent to any server.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col">
              <Link
                to="/live"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-sky-900 shadow-sm transition hover:bg-sky-50"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Launch Live Communication
              </Link>
              <Link
                to="/about"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Read Privacy &amp; Tech Details
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
