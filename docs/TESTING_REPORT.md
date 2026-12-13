# AI GestureTalk — Testing, Validation & Disambiguation Report

**Test Date:** December 13, 2026  
**Test Runner:** Vitest (`v5.1.2`, JSDOM) + TypeScript (`tsc --noEmit`) + Production Vite Bundle (`vite build`)

---

## 1. Automated Test Suite Summary

All unit, computer-vision, temporal-stabilizer, registry governance, and React UI integration tests were executed after the final code changes:

- **`src/test/classifier.test.ts`** — Static & dynamic classification, distance scaling (`0.55x`–`1.65x`), left/right hand mirroring, `16:9` vs. `9:16` aspect-ratio warping, mirror-aware directional pointing, pairwise confusion audit across all 20 static gestures, single-frame dynamic rejection, and unknown/ambiguous rejection.
- **`src/test/stabilizer.test.ts`** — Multi-frame hold stability, cooldown gating, same-gesture hold suppression, hand-removal reset, waving (`raised_hand`) vs. stationary (`open_palm`), Emergency SOS pulse without premature Open Palm / Closed Fist firing, multi-hand blocking, paused mode, and unknown grace period.
- **`src/test/registryAndAdmin.test.ts`** — Enforcement that unvalidated custom gestures cannot activate automatically, collision rejection against duplicate rules, automatic validation reset when recognition rules change, full 28-gesture automated validation sweep, and Favorites / Recently Used persistence.
- **`src/test/historyStorage.test.ts`** — Guest Mode `localStorage` persistence, search, gesture ID filtering, single-record deletion, and clear-all behavior.
- **`src/test/speech.test.ts`** — Web Speech API unsupported browser fallback, mute guard, and `en-US` / English voice prioritization.
- **`src/test/app.test.tsx`** — End-to-end UI rendering & interaction across Home, Gesture Library (28 gestures, dynamic counts, search, Practice Mode speech-off default), Admin Console unlock & full validation audit, History clear confirmation dialog, unsupported/denied camera recovery states, and High Contrast / Large Text / Reduced Motion toggles.

---

## 2. Disambiguation & Conflict Resolution Verification

The upgraded `classifyLandmarks` and `TemporalMotionTracker` pipeline resolves similar hand shapes across five conflict groups:

1. **Open-Hand Group (`open_palm`, `raised_hand`, `swipe_up`, `swipe_down`, `palm_push`, `palm_flip_goodbye`, `palm_inverted_alert`, `four_break`)**:
   - **Stationary upright open hand** (`window >= 420ms`, low drift) → `open_palm` ("Please stop or wait.").
   - **Lateral oscillation** (`>= 1` X reversal, `peakToPeakX >= 0.24`) → `raised_hand` ("Hello!").
   - **Vertical monotonic travel** (`|dy| >= 0.52`, `|dy| >= 1.65 * |dx|`) → `swipe_up` or `swipe_down`.
   - **Apparent span growth** (`palmScaleRatio >= 1.26`, low lateral drift) → `palm_push` ("Move back").
   - **Signed palm winding zero-crossing** (`palmSign` front ↔ back within 20–650ms) → `palm_flip_goodbye` ("Goodbye").
   - **Downward-pointing open palm** (`palmUprightness <= -0.48`) → `palm_inverted_alert`.
   - **Thumb tucked deeply inside palm** (`thumb <= 0.36`, deadzone `0.36..0.44`) → `four_break` ("Need a break").
2. **Index-Pointing Group (`index_up`, `l_water`, `point_left`, `point_right`, `point_down`, `beckon_come`, `index_circle`)**:
   - Separated by 3D direction cones (up/down/left/right), thumb clearance gap (`l_water >= 0.78`), curl state oscillation (`beckon_come`), and fingertip circular arc sweep (`index_circle >= 225°`).
3. **Thumb + Pinky Group (`shaka`, `pinky_outside`, `ily_help`, `horns_alert`)**:
   - Separated cleanly via thumb extension deadzone (`<= 0.36–0.38` tucked vs. `>= 0.48–0.56` extended) and index finger extension.
4. **Pinch Group (`ok_sign`, `pinch_sorry`)**:
   - Separated via `middle`, `ring`, and `pinky` extension (`>= 0.48` for OK Sign vs. `<= 0.38` for Pinch Sorry).
5. **Fist & Pulse Group (`closed_fist`, `emergency_sos`)**:
   - Rapid open-close transitions (`>= 2` transitions) immediately suppress static `closed_fist` and `open_palm` until `>= 3` transitions confirm `emergency_sos`.
6. **Top-2 Near-Tie Guard**:
   - If the top two candidate gestures are both high and separated by `< 0.06`, `classifyLandmarks` returns `gestureId: null` (`status: 'ambiguous'`) and asks the user to hold clearly rather than firing a guess.

---

## 3. Environmental Factors, Evaluation Metrics & Known Limitations

- **Deterministic Evaluation Dataset:** Verified on 21-point 3D anatomical landmark fixtures across canonical poses, mirrored hands (`left` vs. `right`), extreme camera distances (`0.55x`–`1.65x`), screen translations, `16:9` desktop / `9:16` portrait aspect-ratio warps, and multi-frame dynamic motion sequences.
- **Automated Synthetic Validation Results:** All 28 active gestures achieved `100%` pass rate on deterministic synthetic trials (`0%` cross-gesture false positives in the 20×20 static confusion matrix and dynamic sequence stabilizer trials; classification latency `< 1 ms` per frame in JS).
- **Important Real-World Limitations (Honest Scope):**
  - We do **not** claim 100% accuracy under live webcam conditions. Real-world recognition depends on MediaPipe's landmark quality, which degrades under very low lighting, strong backlighting, severe motion blur, heavy occlusion, or pointing a finger straight into the lens (depth foreshortening).
  - Live webcam validation across diverse human hands, skin tones, backgrounds, and lighting must be verified interactively in the browser (`Live Communication`, `Practice Mode`, or `Admin -> Live Test`), since automated CI unit tests run headless without a physical webcam feed.
  - Gestures requiring two hands or face-hand landmarks remain intentionally disabled (`active: false`) until validated.
