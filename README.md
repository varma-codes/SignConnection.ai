# AI GestureTalk

**Your Hands. Your Voice. Your Communication.**

AI GestureTalk is an accessible, privacy-first assistive communication web platform built to help people who cannot speak communicate effortlessly using predefined static and dynamic hand gestures.

**Flow:** Hand Gesture → On-Device MediaPipe AI Recognition & Disambiguation → English Text → Visual Symbol → Spoken Voice → History Log.

---

## Key Features

- **Real-Time Browser Computer Vision:** Uses `@mediapipe/tasks-vision` (`HandLandmarker`) running strictly locally via WebAssembly (`public/mediapipe/wasm` + `public/models/hand_landmarker.task`). Video frames never leave the user's device.
- **28 Verified & Active Gestures (Preserving All Core 8 + 20 New Static & Dynamic Gestures):**
  - **Basic Communication (10):** Thumbs Up 👍, Thumbs Down 👎, Open Palm ✋ *(stationary Stop/Wait)*, OK Sign 👌, Raised Hand ✋ *(waving Hello)*, Index Finger Up ☝️, Closed Fist ✊, Peace / V-Sign ✌️, Pinch / Sorry 🤏, Palm Flip 👋 *(Goodbye)*
  - **Everyday Needs (5):** L-Shape Water 💧, Three Fingers Food 🍽️, Four Fingers Tired/Break ⏸️, Three-Gun Sit 🪑, Pinky Up Go Outside 🌿
  - **Assistance (4):** Shaka Call Me 🤙, Three-Way Help Me 🤟, Beckoning Come Here 🫳, Circular Point Assistance/Call Someone 🔄
  - **Directions & Interaction (6):** Point Left ⬅️, Point Right ➡️, Point Down 👇, Swipe Up ⬆️, Swipe Down ⬇️, Palm Push Move Back 🖐️
  - **Emergency Communication (3):** Emergency Pulse SOS 🆘 *(open-close fist cycle)*, Two-Edge Call for Help 🚨, Inverted Open Palm Alert ⚠️
  - **Proposed / Not Yet Supported (4, inactive):** Two-Hand Heart 🫶, Two-Hand Timeout 🛑, Sleep Near Face 😴, Horizontal Swipe Undo ↩️
- **Conflict Disambiguation & Temporal Motion Engine:** Combines 3D joint angles, span-normalized pairwise distances, mirror-aware directional cones, signed palm winding (`palmSign` zero-crossing), apparent palm expansion (`palmPush`), fingertip circular path tracking (`index_circle`), open-close state transitions (`emergency_sos`), top-2 near-tie ambiguity rejection, multi-frame stability, cooldown, and same-gesture hold suppression.
- **Upgraded Gesture Library & Practice Mode:** Dynamic category counts, search, static/dynamic/favorites/recent/proposed filters, SVG hand illustrations, detailed AI rule inspection, and camera Practice Mode (speech off by default, never pollutes history).
- **Admin Gesture Registry & Validation Console (`/admin`):** Add, edit, upload local illustrations, adjust thresholds/cooldowns, run automated synthetic + live webcam validation tests, and publish gestures. Unvalidated or edited gestures remain inactive until verified.
- **Mobile-First Responsive Experience & PWA Support:** Portrait-optimized mobile camera viewport, bottom quick-tab navigation bar, 44px+ touch targets, front/rear camera switching, Fit/Full Frame toggle, haptic vibration feedback where supported, Fullscreen/expanded view, screen orientation handling, web app manifest (`public/manifest.webmanifest`), PNG app icons, and a privacy-safe static-asset Service Worker (`public/sw.js`).
- **Shared Backend & Offline-Resilient Sync:** Built-in `SpeechSynthesis` (with mobile audio unlock), Guest Mode `localStorage` history, and optional Supabase PostgreSQL cloud sync (`communication_history`, `user_preferences`, `user_gesture_registry`) with Row Level Security and deduplicated UUID outbox retries when connectivity returns.

---

## Documentation & Reports

- [GitHub Research & Repository Comparison Report](./docs/GITHUB_RESEARCH_REPORT.md)
- [Open-Source License Compatibility & IP Audit](./docs/LICENSE_COMPATIBILITY_REPORT.md)
- [Expanded Gesture Catalog & Support Matrix](./docs/GESTURE_CATALOG.md)
- [Testing, Validation & Disambiguation Report](./docs/TESTING_REPORT.md)

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Computer Vision:** MediaPipe Hand Landmarker (`@mediapipe/tasks-vision`), WebRTC `MediaDevices.getUserMedia`, HTML5 Canvas landmark renderer
- **Speech Output:** Browser Web Speech API (`SpeechSynthesis`)
- **Backend / Database (Optional):** Supabase PostgreSQL + Supabase Auth + Row Level Security (`supabase/schema.sql`)
- **Testing:** Vitest, React Testing Library, Playwright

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

3. **Configure optional environment variables (only needed for Supabase cloud sync):**
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Omit to run seamlessly in Guest Mode using browser `localStorage`.

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in Chrome, Edge, Safari, or Firefox.

---

## Testing & Verification Commands

1. **TypeScript Verification:**
   ```bash
   npm run typecheck
   ```
2. **Unit, Computer Vision, Governance & UI Tests:**
   ```bash
   npm test
   ```
3. **Production Build:**
   ```bash
   npm run build
   ```
4. **Cross-Browser & Mobile Responsive E2E Tests (Chrome & Edge):**
   ```bash
   npm run test:e2e
   ```

---

## Deployment Instructions

### Option 1: GitHub Pages (Included Workflow)
The workflow in `.github/workflows/deploy-pages.yml` builds and deploys the website automatically on pushes to `main` for **`https://varma-codes.github.io/SignConnection.ai/`** (served over HTTPS, supporting mobile camera access and PWA installation):
1. In your GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions** (if not auto-enabled by the workflow).
2. *(Optional for Cloud Sync)* Under **Settings → Secrets and variables → Actions → Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never add `SUPABASE_SERVICE_ROLE_KEY`).
3. Push to `main` (or trigger **Actions → Deploy AI GestureTalk to GitHub Pages → Run workflow**). Deep-link SPA navigation (`/live`, `/gestures`, `/history`, `/admin`, `/about`) is handled via `404.html`, and Vite `VITE_BASE_PATH` aligns MediaPipe WASM, model, manifest, and Service Worker paths under `/SignConnection.ai/`.

### Option 2: Vercel + GitHub + Supabase

1. Apply `supabase/schema.sql` in your Supabase SQL Editor to configure `communication_history`, `user_preferences`, and `user_gesture_registry` tables with Row Level Security (RLS).
2. Push the repository to GitHub.
3. Import the repository into Vercel (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
4. Add optional Environment Variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) if enabling shared Supabase cloud sync. Never add `SUPABASE_SERVICE_ROLE_KEY` to frontend variables.
5. Deploy over HTTPS (required for mobile cameras, Service Worker registration, and PWA installation). `vercel.json` configures SPA rewrites, `no-cache` headers on `/sw.js`, `application/manifest+json` for `/manifest.webmanifest`, and `application/wasm` MIME headers for `/mediapipe/wasm/*.wasm`.
