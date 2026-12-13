# Open-Source License Compatibility & IP Audit Report

**Audit Date:** December 13, 2026  
**Project:** AI GestureTalk (`ai-gesturetalk`, MIT/permissive-compatible React + Vite web application)

---

## 1. Purpose & Compliance Policy

Before adopting any library, model, dataset, or algorithmic pattern discovered during GitHub research, every candidate repository was audited for:
1. Presence of an explicit `LICENSE` file or SPDX license identifier.
2. Compatibility with client-side browser distribution in AI GestureTalk.
3. Separation between **permissively licensed software dependencies**, **non-copyrightable mathematical/geometric formulas independently implemented in TypeScript**, and **restricted datasets / unlicensed code**.

**Core Rule Enforced:** Zero source code was copied from unlicensed or copyleft repositories. All new recognition capabilities in `src/cv/` are original TypeScript implementations authored specifically for AI GestureTalk.

---

## 2. Repository License Audit Table

| Repository | Verified License | Commercial / Web App Use | Copyleft / ShareAlike Risk | Status in AI GestureTalk |
|---|---|---|---|---|
| `google-ai-edge/mediapipe` (`@mediapipe/tasks-vision`) | **Apache-2.0** | Permitted (requires notice preservation) | None | **Integrated** via npm (`^1.4.0`) + bundled WASM/model assets |
| `@supabase/supabase-js` | **MIT** | Permitted | None | **Integrated** (existing optional cloud sync) |
| `tensorflow/tfjs-models` | **Apache-2.0** | Permitted | None | **Reviewed only** (redundant alongside MediaPipe WASM) |
| `andypotato/fingerpose` | **MIT** | Permitted | None | **Design reference only** (declarative rule model independently written in TS) |
| `Kazuhito00/hand-gesture-recognition-using-mediapipe` | **Apache-2.0** | Permitted (with notice/attribution) | None | **Design reference only** (wrist-relative & point-history math independently implemented) |
| `PINTO0309/hand-gesture-recognition-using-onnx` | **Apache-2.0** | Permitted | None | **Reviewed only** (Python/ONNX desktop pipeline not needed in browser) |
| `Amey-Thakur/GESTURE-FX` | **MIT** | Permitted | None | **Design reference only** (`palmSign` cross-product & span-growth formulas independently implemented) |
| `andrewslabmd/airpoint-sdk` | **Apache-2.0** | Permitted | None | **Reviewed only** (plugin architecture reference) |
| `ahmetgunduz/Real-time-GesRec` | **MIT** | Permitted | None | **Design reference only** (sliding-window single-activation evaluation) |
| `fandulu/DD-Net` | **MIT** | Permitted | None | **Design reference only** (pairwise joint-distance invariant features) |
| `MahmudulAlam/Unified-Gesture-and-Fingertip-Detection` | **MIT** | Permitted | None | **Excluded** (requires TF-GPU 2.2 server weights) |
| `NVIDIA-AI-IOT/trt_pose_hand` | **MIT** | Permitted | None | **Excluded** (requires NVIDIA TensorRT / Jetson) |
| `collidingScopes/arpeggiator` | **MIT** (in README; no separate LICENSE file) | Caution | Low | **Reviewed only** (no code reused) |
| `ai-forever/dynamic_gestures` | **Apache-2.0 Variant** | Requires reading custom variant terms | Moderate | **Reviewed only** (Python server pipeline not used) |
| `hukenovs/hagrid` (HaGRIDv2) | **CC BY-SA 4.0 Variant / Custom Agreement** | Restricted for bundled weights/dataset under ShareAlike | **High** (ShareAlike propagation if derivative models/datasets are redistributed) | **Taxonomy reference only** — zero images, annotations, or model weights bundled |
| `AbhishekSinghDhadwal/Indian-Sign-Language-Translator` | **GPL-3.0** | Incompatible with non-GPL redistribution | **High (Strong Copyleft)** | **Strictly Excluded** |
| `ErickWendel/live-recognizing-multiple-gestures-tensorflowjs` | **No License Detected** | Default copyright (no redistribution permission) | **High** | **Strictly Excluded** (no code copied) |
| `shubhammore1251/Sign-Language-Recognition-Using-Mediapipe-and-React` | **No License Detected** | Default copyright | **High** | **Strictly Excluded** (no code copied) |
| `nicknochnack/ActionDetectionforSignLanguage` | **No License Detected** | Default copyright | **High** | **Strictly Excluded** (no code copied) |

---

## 3. Dependency & Bundle Impact Assessment

- **Zero new unverified third-party npm packages added.** AI GestureTalk continues to rely strictly on its audited, existing runtime dependencies:
  - `@mediapipe/tasks-vision` (Apache-2.0)
  - `@supabase/supabase-js` (MIT)
  - `lucide-react` (ISC)
  - `react`, `react-dom`, `react-router-dom` (MIT)
- **Zero external tracking models downloaded at runtime from unverified third-party hosts:** All MediaPipe WASM and `hand_landmarker.task` assets remain locally served under `public/mediapipe/wasm/` and `public/models/`.
- **Clean IP Provenance:** All geometric feature extraction (`src/cv/geometry.ts`), temporal state machines (`src/cv/temporal.ts`), rule-based classification & disambiguation (`src/cv/classifier.ts`), gesture registry (`src/data/gestures.ts`, `src/services/gestureRegistry.ts`), SVG illustrations (`src/components/GestureIllustration.tsx`), and UI modules were authored cleanly in TypeScript for this repository.
