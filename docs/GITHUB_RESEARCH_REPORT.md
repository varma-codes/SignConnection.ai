# GitHub Hand Gesture Recognition Research & Repository Comparison Report

**Research Source:** `https://github.com/topics/hand-gesture-recognition` and closely linked ecosystem repositories  
**Evaluation Date:** December 13, 2026  
**Target Platform:** AI GestureTalk (React 19 + TypeScript + Vite + Tailwind CSS v4, client-side browser execution)

---

## 1. Executive Summary

To expand AI GestureTalk's gesture vocabulary and recognition robustness without sacrificing browser-only privacy, accessibility, or React compatibility, 15 repositories from the GitHub `hand-gesture-recognition` topic and related MediaPipe / TensorFlow.js / PyTorch ecosystems were inspected directly (examining READMEs, licenses, dependency manifests, and core source files).

Key architectural findings:
1. **Browser-native landmark pipelines outperform image-frame CNNs for privacy and latency.** Running Google's MediaPipe Hand Landmarker (`@mediapipe/tasks-vision`, Apache-2.0) in WebAssembly and classifying 21 normalized 3D landmarks + temporal trajectories avoids heavy server GPUs, keeps video 100% local, and works across mobile and desktop browsers.
2. **Permissively licensed feature-engineering and trajectory methods transfer cleanly to TypeScript.**
   - **Finger curl + slope-voted directional classification** (`andypotato/fingerpose`, MIT) inspired explicit angle/curl thresholds and directional cones (`index_up`, `point_left`, `point_right`, `point_down`).
   - **Wrist-relative normalization + fingertip trajectory buffers** (`Kazuhito00/hand-gesture-recognition-using-mediapipe`, Apache-2.0) informed our `TemporalMotionTracker` point-history path analysis for circular motions (`index_circle`) and majority-vote frame smoothing.
   - **2D palm-plane cross-product orientation (`palmSign`) & apparent span growth (`palmPush`)** (`Amey-Thakur/GESTURE-FX`, MIT) inspired zero-crossing palm-flip detection (`palm_flip_goodbye`), push-away scaling (`palm_push`), and time-based (frame-rate-independent) state machines.
   - **Pairwise 3D joint collection distances & dual-scale motion** (`fandulu/DD-Net`, MIT) informed span-normalized inter-landmark clearance checks (e.g., thumb-to-index pinch vs. thumb-to-knuckle tuck).
   - **Real-world domain gesture taxonomy & explicit `no_gesture` hard-negative discipline** (`hukenovs/hagrid`, HaGRIDv2) informed our unambiguous finger-state catalog and strict `unknown` rejection logic.
3. **Python/PyTorch/CUDA and TensorRT repositories are unsuitable for direct React runtime integration** (`ahmetgunduz/Real-time-GesRec`, `NVIDIA-AI-IOT/trt_pose_hand`, `MahmudulAlam/Unified-Gesture-and-Fingertip-Detection`), though their sliding-window temporal activation and non-overlapping trigger principles directly strengthen our stabilizer.

---

## 2. Detailed Repository Evaluation (15 Repositories)

| # | Repository | GitHub URL | Language | Recognition Technology | Supported Gestures | Real-Time | Webcam | React Web Integration | Dependencies & Hardware | License |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `google-ai-edge/mediapipe` | https://github.com/google-ai-edge/mediapipe | C++ / TypeScript | BlazePalm + 21-point 3D Hand Landmarker + TFLite Gesture Recognizer | 21 3D landmarks + 7 built-in canned gestures (`Thumb_Up`, `Thumb_Down`, `Victory`, `Open_Palm`, `Closed_Fist`, `Pointing_Up`, `ILoveYou`) | Yes | Yes (WebRTC via `@mediapipe/tasks-vision`) | **Direct** (already integrated via WASM) | `@mediapipe/tasks-vision`; Browser WebGL/CPU | Apache-2.0 |
| 2 | `tensorflow/tfjs-models` (`hand-pose-detection`) | https://github.com/tensorflow/tfjs-models | TypeScript | MediaPipe Hands / TFJS runtime | 21 3D hand keypoints (two-hand capable) | Yes | Yes | **Direct** (NPM JS/TS) | `@tensorflow/tfjs-core`, `@tensorflow-models/hand-pose-detection`; WebGL | Apache-2.0 |
| 3 | `andypotato/fingerpose` | https://github.com/andypotato/fingerpose | JavaScript | Geometric finger curl (`NoCurl`/`HalfCurl`/`FullCurl`) + 8-way slope direction estimator | Extensible declarative gesture descriptions (`thumbs_up`, `victory`, custom) | Yes | Yes (via landmark stream) | **Direct** (lightweight JS or TS reimplementation) | Zero heavy runtime deps; pure JS math | MIT |
| 4 | `Kazuhito00/hand-gesture-recognition-using-mediapipe` | https://github.com/Kazuhito00/hand-gesture-recognition-using-mediapipe | Python / Notebooks | MediaPipe landmarks -> wrist-relative max-abs normalization -> TFLite MLP + `point_history` classifier | Static (`Open`, `Close`, `Pointer`) + dynamic fingertip trajectories (`Stop`, `Clockwise`, `Counter Clockwise`, `Move`) | Yes | Yes (OpenCV) | **Indirect** (Python desktop; normalization & trajectory techniques implemented in TS) | `mediapipe`, `opencv-python`, `tensorflow`, `scikit-learn`; CPU | Apache-2.0 |
| 5 | `PINTO0309/hand-gesture-recognition-using-onnx` | https://github.com/PINTO0309/hand-gesture-recognition-using-onnx | Python / Notebooks | ONNX Runtime palm + landmark + MLP sign & point-history models | Same extensible static + fingertip history pipeline as Kazuhito00 | Yes | Yes (OpenCV) | **Indirect** (ONNX models portable to `onnxruntime-web`, Python app not direct) | `onnxruntime`, `opencv-contrib-python`, `tf2onnx` | Apache-2.0 |
| 6 | `Amey-Thakur/GESTURE-FX` | https://github.com/Amey-Thakur/GESTURE-FX | TypeScript | `@mediapipe/tasks-vision` + span-normalized geometric descriptors & time-based state machines | 5 gestures: Palm Flip (`palmSign` zero-crossing), Swipe, Fist hold, Palm Push (span growth), Two Fingers | Yes | Yes (Browser WebRTC) | **High** (TS + Vite; architectural patterns directly compatible) | `@mediapipe/tasks-vision`; modern browser | MIT |
| 7 | `andrewslabmd/airpoint-sdk` | https://github.com/andrewslabmd/airpoint-sdk | TypeScript / JS | `@mediapipe/tasks-vision` + `onnxruntime-web` touchless gesture runtime | Cursor pointer, pinch click, touchless UI triggers | Yes | Yes (Browser) | **Direct** (ESM TypeScript package) | `@mediapipe/tasks-vision`, `onnxruntime-web` | Apache-2.0 |
| 8 | `hukenovs/hagrid` (HaGRIDv2) | https://github.com/hukenovs/hagrid | Python | Full-frame / bbox CNN & ViT detectors + MediaPipe auto-landmarks (`1,086,158` images) | 33 static gestures (`like`, `dislike`, `palm`, `stop`, `ok`, `call`, `peace`, `rock`, `three`, `four`, `little_finger`, `thumb_index`, etc.) + `no_gesture` | Research / Batch + demo | Yes (`demo.py`) | **No (Dataset/PyTorch)** — taxonomy & negative-class concepts used as reference | `torch`, `torchvision`, `onnx`, `mediapipe==0.10.21`; GPU for training | Custom / CC BY-SA 4.0 variant (see License Report) |
| 9 | `ai-forever/dynamic_gestures` | https://github.com/ai-forever/dynamic_gestures | Python | Dynamic gesture state recognition trained on static HaGRIDv2 features | Dynamic transitions across HaGRID gesture vocabulary | Yes | Yes (Python) | **No** (Python server/desktop) | PyTorch / HaGRID pipeline | Apache-2.0 variant |
| 10 | `ahmetgunduz/Real-time-GesRec` | https://github.com/ahmetgunduz/Real-time-GesRec | Python | PyTorch 3D CNN hierarchical detector + ResNeXt-101 classifier (sliding window + Levenshtein eval) | EgoGesture (83 classes), NvGesture (25), Jester (27) | Yes (GPU) | Yes (video streams) | **No** (PyTorch 3D CNN requires CUDA GPU) | `pytorch`, `torchvision`, CUDA GPU | MIT |
| 11 | `fandulu/DD-Net` | https://github.com/fandulu/DD-Net | Python / Notebooks | Double-feature Double-motion Network (Joint Collection Distances `CD` + slow/fast temporal motion) | SHREC-14 (14 dynamic hand actions), SHREC-28 (28 actions) | Yes | Landmark stream | **Technique only** (pairwise 3D joint distance invariant geometry implemented in TS) | `tensorflow` / `keras`, `scipy`, `numpy` | MIT |
| 12 | `MahmudulAlam/Unified-Gesture-and-Fingertip-Detection` | https://github.com/MahmudulAlam/Unified-Gesture-and-Fingertip-Detection | Python | Single-stage CNN+FCN for simultaneous fingertip regression + gesture probability | Egocentric fingertips + static gesture classes | Yes (GPU) | Yes (OpenCV) | **No** (TensorFlow 2.2 GPU weights) | `tensorflow-gpu==2.2.0`, `opencv-python`, `imgaug` | MIT |
| 13 | `NVIDIA-AI-IOT/trt_pose_hand` | https://github.com/NVIDIA-AI-IOT/trt_pose_hand | Python / Notebooks | ResNet18 TensorRT hand pose + SVM landmark classifier | 21-point skeleton + gesture classification (`fist`, `pan`, `stop`, `peace`, etc.) | Yes | Yes | **No** (NVIDIA Jetson / TensorRT hardware locked) | `torch2trt`, `trt_pose`, NVIDIA GPU/Jetson | MIT |
| 14 | `ErickWendel/live-recognizing-multiple-gestures-tensorflowjs` | https://github.com/ErickWendel/live-recognizing-multiple-gestures-tensorflowjs | JavaScript | TFJS Handpose + FingerPose | `rock`, `paper`, `scissors`, `dont` | Yes | Yes (Browser) | **Reference only** (no license file) | `@tensorflow-models/handpose`, `fingerpose` | None detected |
| 15 | `shubhammore1251/Sign-Language-Recognition-Using-Mediapipe-and-React` | https://github.com/shubhammore1251/Sign-Language-Recognition-Using-Mediapipe-and-React | JavaScript | React + MediaPipe Hands + Firebase | 26 ASL letters + 16 ASL words | Yes | Yes (React Webcam) | **Reference only** (no license file; older `@mediapipe/hands`) | `react@18`, `@mediapipe/hands`, `firebase` | None detected |

*(Additional inspected repositories evaluated for completeness: `nicknochnack/ActionDetectionforSignLanguage` — Python TF/Keras LSTM + MediaPipe Holistic, no license file; `collidingScopes/arpeggiator` — MIT JS + MediaPipe audio controller; `AbhishekSinghDhadwal/Indian-Sign-Language-Translator` — GPL-3.0 Python OpenCV, excluded due to copyleft license incompatibility.)*

---

## 3. Repository Advantages, Limitations, and Selection Rationale

### Selected for Technical Inspiration & Architecture Alignment
1. **`google-ai-edge/mediapipe` (`@mediapipe/tasks-vision`)** — Already powers AI GestureTalk locally via WebAssembly (`public/mediapipe/wasm/vision_wasm_internal.wasm` + `public/models/hand_landmarker.task`). Preserving `HandLandmarker` avoids loading duplicate ML models while giving full access to 21 3D landmarks and handedness metadata.
2. **`andypotato/fingerpose` (MIT)** — Demonstrated that declarative, per-finger curl + direction rules are transparent, fast (< 1 ms per frame), zero-GPU, and debuggable. Limitation: FingerPose only projects 2D XY slopes and lacks temporal motion state machines, palm-facing detection, and confidence margin disambiguation. We therefore implemented an upgraded TypeScript rule engine in `src/cv/` combining 3D joint angles, aspect-ratio correction, and span normalization.
3. **`Amey-Thakur/GESTURE-FX` (MIT)** — Contributed two crucial browser-CV breakthroughs: (a) signed palm orientation (`palmSign`) via the normalized 2D cross product `(P5 - P0) × (P17 - P0)` for instant zero-crossing palm-flip detection (`palm_flip_goodbye`), and (b) time-based (not frame-count-only) temporal guards + apparent `palmSize` expansion detection (`palm_push`) rather than noisy monocular `z`.
4. **`Kazuhito00/hand-gesture-recognition-using-mediapipe` (Apache-2.0)** — Contributed wrist-relative normalization, rolling fingertip point-history classification (`index_circle`), and mode-filtered temporal smoothing.
5. **`fandulu/DD-Net` (MIT)** — Contributed pairwise 3D Joint Collection Distance invariants and slow/fast temporal delta descriptors used to separate tight finger pinches (`pinch_sorry`, `ok_sign`) from curled fists (`closed_fist`).
6. **`hukenovs/hagrid` (HaGRIDv2)** — Served strictly as a taxonomy reference for non-overlapping everyday hand gestures (`like`, `dislike`, `palm`, `ok`, `call`, `one`, `fist`, `peace`, `three`, `four`, `little_finger`, `three_gun`, `rock`) and reinforced the critical importance of an explicit `no_gesture` / `unknown` rejection class.

### Rejected for Direct Runtime Integration
- **PyTorch / TensorRT / TF-GPU Server Repos** (`Real-time-GesRec`, `trt_pose_hand`, `Unified-Gesture-and-Fingertip-Detection`): Require Python backends, CUDA GPUs, or server streaming, violating AI GestureTalk's 100% private in-browser camera requirement.
- **Unlicensed / Copyleft Repos** (`nicknochnack/ActionDetectionforSignLanguage`, `ErickWendel/...`, `shubhammore1251/...`, `AbhishekSinghDhadwal/...` GPL-3.0): Cannot be copied or bundled due to missing open-source licenses or GPL-3.0 copyleft restrictions.

---

## 4. Mapping Researched Techniques to AI GestureTalk Upgrades

| Researched Technique | Origin Repository | Implementation in AI GestureTalk |
|---|---|---|
| Local WASM 21-point 3D Hand Landmarker | `google-ai-edge/mediapipe` | `src/services/mediapipe.ts` (extended with optional handedness extraction) |
| Span-normalized 3D joint angles & finger extension | `andypotato/fingerpose` + existing engine | `src/cv/geometry.ts` (`extractFingerAnalysis` + 3D finger direction vectors) |
| Signed palm winding (`palmSign`) for palm flip | `Amey-Thakur/GESTURE-FX` | `src/cv/geometry.ts` + `src/cv/temporal.ts` (`palm_flip_goodbye`) |
| Apparent palm span expansion (`palmPush`) | `Amey-Thakur/GESTURE-FX` | `src/cv/temporal.ts` (`palm_push` -> Move Back) |
| Fingertip trajectory loop detection | `Kazuhito00/hand-gesture-recognition-using-mediapipe` | `src/cv/temporal.ts` (`index_circle` angular sweep tracker) |
| Open ↔ Closed state alternation & Finger curl oscillation | `ahmetgunduz/Real-time-GesRec` sliding window | `src/cv/temporal.ts` (`emergency_sos` & `beckon_come`) |
| Pairwise inter-landmark pinch & spread distances | `fandulu/DD-Net` (JCD concept) | `src/cv/geometry.ts` (`thumbIndexPinchDist`, `indexMiddleSpread`, `thumbPalmClearance`) |
| Declarative registry & ambiguity margin guard | `fingerpose` + `hukenovs/hagrid` (`no_gesture`) | `src/data/gestures.ts` + `src/cv/classifier.ts` (margin & conflict disambiguation) |
