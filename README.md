# AI GestureTalk

**Your Hands. Your Voice. Your Communication.**

AI GestureTalk is an accessible, privacy-first assistive communication web application built to help people who cannot speak communicate effortlessly using simple predefined hand gestures.

**Flow:** Hand Gesture → On-Device MediaPipe AI Recognition → English Text → Visual Symbol → Spoken Voice → History Log.

---

## Key Features

- **Real-Time Browser Computer Vision:** Uses `@mediapipe/tasks-vision` (`HandLandmarker`) running locally via WebAssembly (`public/mediapipe/wasm` + `public/models/hand_landmarker.task`). Video never leaves the user's device.
- **All 8 Predefined Communication Gestures:**
  1. **THUMBS UP 👍** → `"Yes, everything is okay."`
  2. **THUMBS DOWN 👎** → `"No, I don't want that."`
  3. **OPEN PALM ✋** *(stationary)* → `"Please stop or wait."`
  4. **OK SIGN 👌** → `"Everything is good."`
  5. **RAISED HAND ✋** *(waving motion)* → `"Hello!"`
  6. **SHAKA GESTURE 🤙** → `"Please call me."`
  7. **INDEX FINGER UP ☝️** → `"Please wait a moment."`
  8. **CLOSED FIST ✊** → `"Thank you!"`
- **Temporal Motion Separation (Stop vs. Hello):** Evaluates lateral wrist/knuckle oscillation and direction reversals across frames so holding an open palm still confirms **Stop / Wait**, while waving triggers **Hello!**—never firing both simultaneously.
- **Stability, Debouncing & Error Guards:** Multi-frame stability confirmation window, recognition cooldown, same-gesture hold suppression (does not repeatedly speak while held), multi-hand warning, no-hand guidance, and explicit rejection (`"Gesture not recognized. Please try again."`) for low-confidence or unsupported poses.
- **English Text-to-Speech (Web Speech API):** Automatic speech on confirmation (can be toggled off), manual **Speak** / **Repeat Voice** buttons, **Mute / Unmute**, English voice selection, speaking speed control, and non-overlapping utterance cancellation.
- **Interactive Gesture Library & Practice Mode:** Searchable, category-filtered cards with custom SVG illustrations, Stop vs. Hello explainer, detailed tips, and live camera Practice Mode (speech off by default unless enabled by the user).
- **Communication History (Guest & Optional Cloud Sync):** Works immediately in Guest Mode via `localStorage` with search, gesture filtering, single delete, and clear-all confirmation; optionally syncs privately to Supabase PostgreSQL (`communication_history` table with Row Level Security).
- **Accessibility & Responsive Design:** High Contrast mode, Large Text mode, Reduced Motion mode, `aria-live` announcements, `44px+` touch targets, and responsive layouts across phones, tablets, laptops, and desktops.

> **Important Scope Note:** These 8 gestures are application-defined assistive shortcuts, not full sign-language (ASL/BSL) translation.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Computer Vision:** MediaPipe Hand Landmarker (`@mediapipe/tasks-vision`), WebRTC `MediaDevices.getUserMedia`, HTML5 Canvas landmark renderer
- **Speech Output:** Browser Web Speech API (`SpeechSynthesis`)
- **Backend / Database (Optional):** Supabase PostgreSQL + Supabase Auth + Row Level Security (`supabase/schema.sql`)
- **Testing:** Vitest, React Testing Library, Playwright
- **Deployment:** Vercel (`vercel.json`)

---

## Project Structure

```text
├── public/
│   ├── mediapipe/wasm/        # Local MediaPipe WASM runtime files
│   ├── models/                # Local hand_landmarker.task model
│   └── favicon.svg
├── scripts/
│   └── copy-mediapipe.mjs     # Syncs WASM files from node_modules to public/
├── src/
│   ├── components/            # Navbar, Footer, Logo, PracticeModal, AuthModal, Illustrations
│   ├── context/               # AccessibilityContext, AuthContext, SpeechContext
│   ├── cv/                    # geometry.ts, temporal.ts, classifier.ts, stabilizer.ts, landmarkRenderer.ts
│   ├── data/                  # All 8 gesture definitions, thresholds, messages, tips
│   ├── hooks/                 # useCamera.ts (permission states, track release, front/rear switch)
│   ├── pages/                 # Home, LiveCommunication, GestureLibrary, History, AboutPrivacy
│   ├── services/              # mediapipe.ts, speech.ts, supabase.ts, historyStorage.ts
│   ├── test/                  # Unit, CV classification, stabilizer, speech, history, UI tests
│   └── types/                 # Shared TypeScript interfaces
├── supabase/
│   └── schema.sql             # communication_history table, indexes, RLS policies
├── .env.example
├── vercel.json
└── vite.config.ts
```

---

## Local Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Ensure local MediaPipe WASM assets exist (already staged in `public/mediapipe/wasm`):**
   ```bash
   npm run copy:mediapipe
   ```

3. **Configure optional environment variables (only needed if enabling Supabase cloud sync):**
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. **Never** add a Supabase service-role key to frontend `.env` files.
   *(If omitted, AI GestureTalk runs seamlessly in Guest Mode using browser `localStorage`.)*

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in Chrome, Edge, Safari, or Firefox.

---

## Supabase Database Setup (Optional Cloud Sync)

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and execute the contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `public.communication_history` with `id`, `user_id`, `gesture_id`, `gesture_name`, `gesture_symbol`, `recognized_message`, `confidence_score`, `created_at`.
   - Adds indexes on `(user_id, created_at DESC)` and `(gesture_id)`.
   - Enables Row Level Security (`SELECT`, `INSERT`, `DELETE` scoped to `auth.uid() = user_id`).
3. Enable Email/Password authentication under **Authentication → Providers** in Supabase if you want users to sign in optionally via the **Cloud Sync** modal.

---

## Testing Instructions

1. **TypeScript Check:**
   ```bash
   npm run typecheck
   ```

2. **Unit, Computer Vision & UI Integration Test Suite:**
   ```bash
   npm test
   ```
   Covers:
   - Geometric & aspect-ratio-normalized classification of all 8 gestures
   - Mirrored (left vs. right) hand & multi-distance invariance
   - Temporal wave analysis distinguishing **Open Palm (Stop)** vs. **Raised Hand (Hello)**
   - Multi-frame stabilization, cooldown, repeat-speech suppression, multi-hand & unknown pose rejection
   - Web Speech fallback & mute behavior
   - Guest history persistence, filtering, deletion, and UI accessibility toggles

3. **Production Build Verification:**
   ```bash
   npm run build
   ```

4. **Known Testing Limitations:**
   - Automated unit tests verify landmark math and temporal stabilization with deterministic 21-point 3D landmark fixtures; real webcam lighting, background clutter, skin tone, and camera lens quality are verified interactively in browser testing.
   - `getUserMedia` requires `https://` in production (or `http://localhost` during local development).

---

## Deployment Instructions (Vercel + GitHub)

1. Push the repository to GitHub.
2. Import the repository into [Vercel](https://vercel.com).
3. Framework preset: **Vite** (`npm run build`, output directory: `dist`).
4. Add optional Environment Variables in Vercel Project Settings (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
5. Deploy. `vercel.json` automatically configures SPA routing rewrites and `application/wasm` headers for `/mediapipe/wasm/*.wasm`.
