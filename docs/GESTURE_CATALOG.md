# AI GestureTalk — Expanded Gesture Catalog & Support Matrix

**Total Registry Entries:** 32  
**Active, Implemented & Tested Gestures:** 28 (8 preserved Core + 20 newly implemented static & dynamic)  
**Proposed / Not Yet Supported (Inactive):** 4 (held disabled until multi-hand / multi-modal validation)

> **Communication Meaning Notice:** All gesture meanings below are application-defined assistive shortcuts designed for clear geometric/temporal separability and reliable everyday communication, rather than claims of universal ASL/BSL sign-language equivalence.

---

## 1. Status Breakdown (Researched vs. Proposed vs. Implemented vs. Tested vs. Not Supported)

| Stage | Count | Description |
|---|---:|---|
| **Researched (from GitHub / HaGRID / MediaPipe / Gesture-FX / Kazuhito00)** | 35+ | Hand postures and trajectories surveyed across HaGRIDv2 (33 classes + `no_gesture`), Kazuhito00 (`Open`, `Close`, `Pointer`, `Clockwise`, `Counter Clockwise`), and Gesture-FX (`palmFlip`, `swipe`, `palmPush`, `fist`, `twoFingers`). |
| **Proposed for Assistive Communication** | 32 | Mapped cleanly across 5 everyday communication categories (Basic, Everyday Needs, Assistance, Directions & Interaction, Emergency). |
| **Implemented & Active in Engine** | 28 | Configured in `src/data/gestures.ts` with full `landmarkConditions`, `temporalConditions`, disambiguation rules, custom SVG illustrations, and voice output. |
| **Successfully Verified in Automated Validation Suite** | 28 | All 28 active gestures verified (`testingStatus: 'verified'`) across geometric invariance, temporal trajectories, and cross-gesture conflict checks. |
| **Proposed / Not Yet Supported (Inactive)** | 4 | `two_hand_heart`, `two_hand_timeout`, `cheek_tired`, `swipe_left_undo` — held `active: false` in the registry because they require dual-hand tracking, face-hand fusion, or carry single-sweep wave ambiguity. |

---

## 2. Preserved Core 8 Gestures (Backward-Compatible)

| # | ID | Gesture Name | Symbol | Category | Type | English Output Message | Status |
|---|---|---|---|---|---|---|---|
| 1 | `thumbs_up` | THUMBS UP | 👍 | Basic Communication | Static | `"Yes, everything is okay."` | Implemented & Tested |
| 2 | `thumbs_down` | THUMBS DOWN | 👎 | Basic Communication | Static | `"No, I don't want that."` | Implemented & Tested |
| 3 | `open_palm` | OPEN PALM | ✋ | Basic Communication | Static (Stationary) | `"Please stop or wait."` | Implemented & Tested |
| 4 | `ok_sign` | OK SIGN | 👌 | Basic Communication | Static | `"Everything is good."` | Implemented & Tested |
| 5 | `raised_hand` | RAISED HAND | ✋ | Basic Communication | Dynamic (Wave X) | `"Hello!"` | Implemented & Tested |
| 6 | `shaka` | SHAKA GESTURE | 🤙 | Assistance | Static | `"Please call me."` | Implemented & Tested |
| 7 | `index_up` | INDEX FINGER UP | ☝️ | Basic Communication | Static | `"Please wait a moment."` | Implemented & Tested |
| 8 | `closed_fist` | CLOSED FIST | ✊ | Basic Communication | Static | `"Thank you!"` | Implemented & Tested |

---

## 3. Newly Implemented & Verified Gestures (20 Additions)

### A. Basic Communication (+3 -> 10 total in category)
| ID | Name | Symbol | Method | Recognition Rule | English Output Message | Status |
|---|---|---|---|---|---|---|
| `v_sign` | PEACE / V-SIGN | ✌️ | Static | Index + Middle extended & spread (`gap >= 0.22`), T/R/P folded | `"Please, could you help with this?"` | Verified |
| `pinch_sorry` | PINCH GESTURE | 🤏 | Static | Thumb-Index pinched (`<= 0.34`), M/R/P folded | `"I am sorry. Excuse me."` | Verified |
| `palm_flip_goodbye` | PALM FLIP | 👋 | Dynamic (`palm_flip`) | Signed palm winding `palmSign` zero-crossing in 20–650ms, >=3 fingers open | `"Goodbye! See you soon."` | Verified |

### B. Everyday Needs (+5 -> 5 total in category)
| ID | Name | Symbol | Method | Recognition Rule | English Output Message | Status |
|---|---|---|---|---|---|---|
| `l_water` | L-SHAPE (WATER) | 💧 | Static | Index UP + Thumb sideways (`gap >= 0.78`), M/R/P folded | `"I need water, please."` | Verified |
| `three_food` | THREE FINGERS (FOOD) | 🍽️ | Static | Index + Middle + Ring extended, Thumb & Pinky folded, no pinch | `"I need food. I am hungry."` | Verified |
| `four_break` | FOUR FINGERS (BREAK) | ⏸️ | Static | I/M/R/P extended, Thumb tucked across palm (`<= 0.36`) | `"I am tired. I need a break."` | Verified |
| `three_sit` | THREE-GUN (SIT) | 🪑 | Static | Thumb + Index + Middle extended, R/P folded | `"I need to sit down, please."` | Verified |
| `pinky_outside` | PINKY FINGER UP | 🌿 | Static | Pinky extended only, Thumb & I/M/R folded | `"I need to go outside."` | Verified |

### C. Assistance (+3 -> 4 total in category)
| ID | Name | Symbol | Method | Recognition Rule | English Output Message | Status |
|---|---|---|---|---|---|---|
| `ily_help` | THREE-WAY OPEN (HELP) | 🤟 | Static | Thumb + Index + Pinky extended (`thumb >= 0.56`), M/R folded | `"I need help. Please assist me."` | Verified |
| `beckon_come` | BECKONING GESTURE | 🫳 | Dynamic (`index_curl_pulse`) | Index curls >= 2 times within 1.8s while M/R/P remain folded | `"Please come closer."` | Verified |
| `index_circle` | CIRCULAR POINT | 🔄 | Dynamic (`index_circle`) | Index fingertip sweeps >= 225° circular arc (`R >= 0.16`) | `"I need assistance. Please ask someone to help."` | Verified |

### D. Directions & Interaction (+6 -> 6 total in category)
| ID | Name | Symbol | Method | Recognition Rule | English Output Message | Status |
|---|---|---|---|---|---|---|
| `point_left` | POINT LEFT | ⬅️ | Static (mirror-aware) | Index horizontal left (`x <= -0.62`), T/M/R/P folded | `"Look or go to the left."` | Verified |
| `point_right` | POINT RIGHT | ➡️ | Static (mirror-aware) | Index horizontal right (`x >= 0.62`), T/M/R/P folded | `"Look or go to the right."` | Verified |
| `point_down` | POINT DOWN | 👇 | Static | Index downward (`y >= 0.56`), T/M/R/P folded | `"Look right here."` | Verified |
| `swipe_up` | SWIPE UP | ⬆️ | Dynamic (`swipe_up`) | Open hand monotonic vertical travel `netDy <= -0.52` | `"Please look or move up."` | Verified |
| `swipe_down` | SWIPE DOWN | ⬇️ | Dynamic (`swipe_down`) | Open hand monotonic vertical travel `netDy >= 0.52` | `"Please move or put down."` | Verified |
| `palm_push` | PALM PUSH FORWARD | 🖐️ | Dynamic (`palm_push`) | Open palm span ratio `>= 1.26` over 220–800ms, low lateral drift | `"Please move back a little."` | Verified |

### E. Emergency Communication (+3 -> 3 total in category)
| ID | Name | Symbol | Method | Recognition Rule | English Output Message | Status |
|---|---|---|---|---|---|---|
| `emergency_sos` | EMERGENCY PULSE (SOS) | 🆘 | Dynamic (`open_close_pulse`) | >= 3 crisp Open-Palm ↔ Closed-Fist transitions in 2.2s | `"Emergency! I need assistance immediately."` | Verified |
| `horns_alert` | TWO-EDGE ALERT | 🚨 | Static | Index + Pinky extended, Thumb (`<= 0.36`) & M/R folded | `"Call for help right away!"` | Verified |
| `palm_inverted_alert` | INVERTED OPEN PALM | ⚠️ | Static | All 5 fingers extended pointing downward (`palmUprightness <= -0.48`) | `"Urgent! Please pay attention and help now."` | Verified |

---

## 4. Proposed / Not Yet Supported Gestures (Inactive)

| ID | Name | Symbol | Reason Held Inactive (`active: false`) |
|---|---|---|---|
| `two_hand_heart` | TWO-HAND HEART (PROPOSED) | 🫶 | Requires paired two-hand landmark alignment (live mode preserves single-hand accessibility & multi-hand guard). |
| `two_hand_timeout` | TWO-HAND TIMEOUT (PROPOSED) | 🛑 | Requires perpendicular two-hand intersection tracking. |
| `cheek_tired` | SLEEP / REST NEAR FACE (PROPOSED) | 😴 | Requires FaceLandmarker + HandLandmarker coordinate fusion. |
| `swipe_left_undo` | HORIZONTAL SWIPE BACK (PROPOSED) | ↩️ | Disabled by conflict audit: single horizontal sweep risks overlapping with the initial stroke of `raised_hand` (Hello wave). |
