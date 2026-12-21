export type BuiltinGestureId =
  // Preserved Core 8 Gestures
  | 'thumbs_up'
  | 'thumbs_down'
  | 'open_palm'
  | 'ok_sign'
  | 'raised_hand'
  | 'shaka'
  | 'index_up'
  | 'closed_fist'
  // Expanded Basic Communication (Static & Dynamic)
  | 'v_sign'
  | 'pinch_sorry'
  | 'palm_flip_goodbye'
  // Expanded Assistance
  | 'ily_help'
  | 'beckon_come'
  | 'index_circle'
  // Expanded Everyday Needs
  | 'l_water'
  | 'three_food'
  | 'four_break'
  | 'three_sit'
  | 'pinky_outside'
  // Expanded Directions & Interaction
  | 'point_left'
  | 'point_right'
  | 'point_down'
  | 'swipe_up'
  | 'swipe_down'
  | 'palm_push'
  // Expanded Emergency Communication
  | 'emergency_sos'
  | 'horns_alert'
  | 'palm_inverted_alert'
  // Proposed / Experimental (Not Yet Supported / Inactive until validated)
  | 'two_hand_heart'
  | 'two_hand_timeout'
  | 'cheek_tired'
  | 'swipe_left_undo';

export type GestureId = BuiltinGestureId | (string & {});

export type GestureCategory =
  | 'basic'
  | 'assistance'
  | 'needs'
  | 'directions'
  | 'emergency';

export type RecognitionMethod =
  | 'geometric_static'
  | 'temporal_wave'
  | 'temporal_oscillation'
  | 'temporal_trajectory'
  | 'temporal_scale'
  | 'temporal_palm_flip'
  | 'temporal_circle'
  | 'experimental';

export type FingerStateExpectation = 'extended' | 'folded' | 'pinched' | 'any';

export type DirectionConstraint =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'sideways'
  | 'any';

export interface FingerConditionRule {
  state: FingerStateExpectation;
  min?: number;
  max?: number;
  direction?: DirectionConstraint;
}

export interface LandmarkConditionSpec {
  thumb: FingerConditionRule;
  index: FingerConditionRule;
  middle: FingerConditionRule;
  ring: FingerConditionRule;
  pinky: FingerConditionRule;
  thumbIndexPinchMax?: number;
  thumbIndexPinchMin?: number;
  indexMiddleGapMin?: number;
  thumbIndexGapMin?: number;
  thumbTuckedInPalm?: boolean;
  palmUprightMin?: number;
  palmUprightMax?: number;
}

export type TemporalMotionType =
  | 'stationary'
  | 'wave_x'
  | 'open_close_pulse'
  | 'index_curl_pulse'
  | 'swipe_up'
  | 'swipe_down'
  | 'palm_push'
  | 'palm_flip'
  | 'index_circle'
  | 'none';

export interface TemporalConditionSpec {
  motionType: TemporalMotionType;
  minDurationMs?: number;
  minReversals?: number;
  minDisplacementNorm?: number;
  minScaleRatio?: number;
  minTransitions?: number;
  minCircleSweepDeg?: number;
}

export type HandOrientationSupport =
  | 'left_or_right'
  | 'upright'
  | 'inverted'
  | 'sideways'
  | 'front_or_back_flip'
  | 'any_orientation';

export type TestingStatus = 'verified' | 'testing' | 'untested' | 'not_supported';

export interface GestureTestSummary {
  totalCases: number;
  passedCases: number;
  accuracy: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
  avgLatencyMs: number;
  lastTestedAt: string;
  notes: string;
}

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface GestureDefinition {
  id: GestureId;
  name: string;
  shortName: string;
  symbol: string;
  illustrationId: string;
  customIllustrationUrl?: string;
  meaning: string;
  message: string;
  exampleSentence: string;
  speakable: boolean;
  category: GestureCategory;
  categoryLabel: string;
  isDynamic: boolean;
  isCoreLegacy?: boolean;
  recognitionMethod: RecognitionMethod;
  landmarkConditions: LandmarkConditionSpec;
  temporalConditions?: TemporalConditionSpec;
  confidenceThreshold: number;
  stabilityDurationMs: number;
  cooldownMs: number;
  supportedOrientations: HandOrientationSupport[];
  testingStatus: TestingStatus;
  active: boolean;
  conflictGroup?: string;
  howToPerform: string[];
  recognitionTips: string[];
  beginnerInstructions: string;
  recognitionLogicSummary: string;
  accentColor: string;
  testSummary?: GestureTestSummary;
}

export interface FingerAnalysis {
  index: number;
  middle: number;
  ring: number;
  pinky: number;
  thumb: number;
  thumbUpwardness: number;
  thumbIndexPinchDist: number;
  thumbIndexGap: number;
  thumbClearance: number;
  thumbTuckScore: number;
  indexMiddleGap: number;
  palmSpread: number;
  palmUprightness: number;
  palmSign: number;
  palmSize: number;
  indexDir: LandmarkPoint;
  indexTip: LandmarkPoint;
  palmCenter: LandmarkPoint;
  openHandPoseScore: number;
  closedFistPoseScore: number;
}

export interface TemporalWaveMetrics {
  sampleCount: number;
  windowDurationMs: number;
  peakToPeakX: number;
  cumulativeTravelX: number;
  directionReversals: number;
  meanSpeed: number;
  isStationary: boolean;
  isWaving: boolean;
  waveScore: number;
  stationaryScore: number;
  // Extended temporal trajectory & state-machine metrics
  netDx: number;
  netDy: number;
  swipeUpScore: number;
  isSwipingUp: boolean;
  swipeDownScore: number;
  isSwipingDown: boolean;
  palmScaleRatio: number;
  palmPushScore: number;
  isPushingForward: boolean;
  openCloseTransitions: number;
  emergencyPulseScore: number;
  isEmergencyPulsing: boolean;
  indexCurlTransitions: number;
  beckonScore: number;
  isBeckoning: boolean;
  circleSweepDeg: number;
  circleRadius: number;
  circleScore: number;
  isCircling: boolean;
  palmFlipScore: number;
  palmFlipDetected: boolean;
}

export interface FrameClassification {
  gestureId: GestureId | null;
  confidence: number;
  reason: string;
  ambiguousWith?: GestureId[];
  scores: Record<string, number>;
  features: FingerAnalysis;
  temporal: TemporalWaveMetrics;
}

export type DetectionStatus =
  | 'idle'
  | 'paused'
  | 'no_hand'
  | 'multiple_hands'
  | 'stabilizing'
  | 'confirmed'
  | 'cooldown'
  | 'ambiguous'
  | 'unknown';

export type RecognitionPipelineState =
  | 'INITIALIZING'
  | 'WAITING_FOR_HAND'
  | 'DETECTING_HAND'
  | 'ANALYZING_GESTURE'
  | 'VALIDATING_GESTURE'
  | 'GESTURE_RECOGNIZED'
  | 'WAITING_FOR_GESTURE_CHANGE'
  | 'READY_FOR_NEXT_GESTURE'
  | 'ERROR';

export interface StabilizedRecognitionState {
  status: DetectionStatus;
  pipelineState: RecognitionPipelineState;
  candidateGesture: GestureDefinition | null;
  confirmedGesture: GestureDefinition | null;
  confidence: number;
  stabilityProgress: number; // 0 to 1
  handCount: number;
  message: string;
  shouldSpeakAndSave: boolean;
  confirmationId: number;
  recognitionLatencyMs: number | null;
  frameClassification: FrameClassification | null;
}

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'unsupported'
  | 'stopped'
  | 'error';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CommunicationHistoryRecord {
  id: string;
  user_id: string | null;
  gesture_id: GestureId;
  gesture_name: string;
  gesture_symbol: string;
  recognized_message: string;
  confidence_score: number;
  created_at: string;
  storage_source?: 'local' | 'supabase';
  sync_status?: 'synced' | 'pending' | 'failed';
}

export interface AccessibilitySettings {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
}
