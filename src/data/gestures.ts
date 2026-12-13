import type { GestureDefinition, GestureId } from '../types/gesture';

export const GESTURES: GestureDefinition[] = [
  {
    id: 'thumbs_up',
    name: 'THUMBS UP',
    shortName: 'Thumbs Up',
    symbol: '👍',
    meaning: 'Yes / Everything is okay.',
    message: 'Yes, everything is okay.',
    category: 'responses',
    categoryLabel: 'Responses',
    isDynamic: false,
    confidenceThreshold: 0.74,
    howToPerform: [
      'Curl your index, middle, ring, and pinky fingers gently into your palm.',
      'Extend your thumb straight upward toward the ceiling.',
      'Hold your hand sideways in clear view of the camera for half a second.',
    ],
    recognitionTips: [
      'Keep your thumb clearly above your knuckles so it stands out from a closed fist.',
      'Avoid tilting your thumb diagonally downward.',
    ],
    recognitionLogicSummary:
      'Thumb straightness & upward vertical projection (> 0.55) with all four other fingers folded.',
    accentColor: 'emerald',
  },
  {
    id: 'thumbs_down',
    name: 'THUMBS DOWN',
    shortName: 'Thumbs Down',
    symbol: '👎',
    meaning: 'No.',
    message: "No, I don't want that.",
    category: 'responses',
    categoryLabel: 'Responses',
    isDynamic: false,
    confidenceThreshold: 0.74,
    howToPerform: [
      'Curl your index, middle, ring, and pinky fingers gently into your palm.',
      'Point your thumb straight downward toward the floor.',
      'Keep your hand steady in front of the camera.',
    ],
    recognitionTips: [
      'Make sure your whole hand stays inside the camera frame when pointing down.',
      'Point the thumb vertically downward rather than sideways.',
    ],
    recognitionLogicSummary:
      'Thumb straightness & downward vertical projection (< -0.55) with all four other fingers folded.',
    accentColor: 'rose',
  },
  {
    id: 'open_palm',
    name: 'OPEN PALM',
    shortName: 'Open Palm',
    symbol: '✋',
    meaning: 'Stop / Wait.',
    message: 'Please stop or wait.',
    category: 'controls',
    categoryLabel: 'Actions & Control',
    isDynamic: false,
    confidenceThreshold: 0.76,
    howToPerform: [
      'Open all five fingers naturally with your palm facing the camera.',
      'Keep your hand upright and hold it completely still for about 0.6 seconds.',
      'Do not wave side to side (waving triggers Hello instead).',
    ],
    recognitionTips: [
      'Hold steady — our temporal stabilizer requires minimal lateral movement to confirm Stop / Wait.',
      'Keep fingers separated slightly so each finger joint is clearly visible.',
    ],
    recognitionLogicSummary:
      'All fingers extended in an upright palm while temporal wrist motion stays stationary.',
    accentColor: 'amber',
  },
  {
    id: 'ok_sign',
    name: 'OK SIGN',
    shortName: 'OK Sign',
    symbol: '👌',
    meaning: 'Perfect / Good.',
    message: 'Everything is good.',
    category: 'responses',
    categoryLabel: 'Responses',
    isDynamic: false,
    confidenceThreshold: 0.73,
    howToPerform: [
      'Touch the tip of your thumb and index finger together to form a small circle.',
      'Extend your middle, ring, and pinky fingers upward.',
      'Face your palm slightly toward the camera so the circle is visible.',
    ],
    recognitionTips: [
      'Keep your middle, ring, and pinky fingers straight and clearly separated from the circle.',
      'Pinch the thumb and index fingertips close together.',
    ],
    recognitionLogicSummary:
      'Normalized thumb-to-index tip distance forms a closed loop (< 0.50 palm units) while middle, ring, and pinky remain extended.',
    accentColor: 'teal',
  },
  {
    id: 'raised_hand',
    name: 'RAISED HAND',
    shortName: 'Raised Hand',
    symbol: '✋',
    meaning: 'Hello.',
    message: 'Hello!',
    category: 'social',
    categoryLabel: 'Social & Contact',
    isDynamic: true,
    confidenceThreshold: 0.72,
    howToPerform: [
      'Raise your open hand with fingers extended and palm facing forward.',
      'Wave deliberately from left to right two or more times.',
      'Maintain a smooth waving motion within the camera frame.',
    ],
    recognitionTips: [
      'Use a clear side-to-side wave rather than holding still (holding still triggers Stop / Wait).',
      'Keep your open hand inside the camera view while waving.',
    ],
    recognitionLogicSummary:
      'Open palm shape combined with temporal lateral oscillation & direction reversals across recent video frames.',
    accentColor: 'sky',
  },
  {
    id: 'shaka',
    name: 'SHAKA GESTURE',
    shortName: 'Shaka Gesture',
    symbol: '🤙',
    meaning: 'Call me.',
    message: 'Please call me.',
    category: 'social',
    categoryLabel: 'Social & Contact',
    isDynamic: false,
    confidenceThreshold: 0.74,
    howToPerform: [
      'Fold your index, middle, and ring fingers into your palm.',
      'Extend both your thumb and your little (pinky) finger outward.',
      'Hold the gesture steady toward the camera.',
    ],
    recognitionTips: [
      'Make sure your pinky finger is visibly extended so it is distinguished from Thumbs Up.',
      'Keep the middle three fingers clearly curled.',
    ],
    recognitionLogicSummary:
      'Thumb and pinky extended outward while index, middle, and ring fingers remain folded.',
    accentColor: 'indigo',
  },
  {
    id: 'index_up',
    name: 'INDEX FINGER UP',
    shortName: 'Index Finger Up',
    symbol: '☝️',
    meaning: 'One moment.',
    message: 'Please wait a moment.',
    category: 'controls',
    categoryLabel: 'Actions & Control',
    isDynamic: false,
    confidenceThreshold: 0.74,
    howToPerform: [
      'Point your index finger straight upward.',
      'Fold your middle, ring, and pinky fingers into your palm.',
      'Keep your thumb tucked comfortably over your folded middle finger.',
    ],
    recognitionTips: [
      'Keep the index finger upright rather than pointing directly toward the lens.',
      'Ensure middle, ring, and pinky stay tucked in.',
    ],
    recognitionLogicSummary:
      'Index finger extended upward with middle, ring, and pinky folded and no thumb-index pinch.',
    accentColor: 'cyan',
  },
  {
    id: 'closed_fist',
    name: 'CLOSED FIST',
    shortName: 'Closed Fist',
    symbol: '✊',
    meaning: 'Thank you.',
    message: 'Thank you!',
    category: 'responses',
    categoryLabel: 'Responses',
    isDynamic: false,
    confidenceThreshold: 0.75,
    howToPerform: [
      'Curl all four fingers snugly into your palm.',
      'Tuck your thumb across the front or side of your curled fingers.',
      'Show the front or side of your fist calmly to the camera.',
    ],
    recognitionTips: [
      'Keep your thumb tucked in rather than pointing up or down so it stays distinct from Thumbs Up/Down.',
      'Hold steady for half a second to confirm.',
    ],
    recognitionLogicSummary:
      'All four fingers folded cleanly with thumb tucked near the knuckles rather than projected up or down.',
    accentColor: 'violet',
  },
];

export const GESTURE_BY_ID: Record<GestureId, GestureDefinition> = GESTURES.reduce(
  (acc, gesture) => {
    acc[gesture.id] = gesture;
    return acc;
  },
  {} as Record<GestureId, GestureDefinition>,
);

export const GESTURE_CATEGORIES: Array<{
  id: 'all' | GestureDefinition['category'];
  label: string;
}> = [
  { id: 'all', label: 'All Gestures (8)' },
  { id: 'responses', label: 'Responses' },
  { id: 'controls', label: 'Actions & Control' },
  { id: 'social', label: 'Social & Contact' },
];
