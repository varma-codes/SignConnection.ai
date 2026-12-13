export type GestureId =
  | 'thumbs_up'
  | 'thumbs_down'
  | 'open_palm'
  | 'ok_sign'
  | 'raised_hand'
  | 'shaka'
  | 'index_up'
  | 'closed_fist';

export type GestureCategory = 'responses' | 'controls' | 'social';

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
  meaning: string;
  message: string;
  category: GestureCategory;
  categoryLabel: string;
  isDynamic: boolean;
  confidenceThreshold: number;
  howToPerform: string[];
  recognitionTips: string[];
  recognitionLogicSummary: string;
  accentColor: string;
}

export interface FingerAnalysis {
  index: number;
  middle: number;
  ring: number;
  pinky: number;
  thumb: number;
  thumbUpwardness: number;
  thumbIndexPinchDist: number;
  palmSpread: number;
  palmUprightness: number;
  palmSize: number;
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
}

export interface FrameClassification {
  gestureId: GestureId | null;
  confidence: number;
  reason: string;
  scores: Record<GestureId, number>;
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
  | 'unknown';

export interface StabilizedRecognitionState {
  status: DetectionStatus;
  candidateGesture: GestureDefinition | null;
  confirmedGesture: GestureDefinition | null;
  confidence: number;
  stabilityProgress: number; // 0 to 1
  handCount: number;
  message: string;
  shouldSpeakAndSave: boolean;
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
}

export interface AccessibilitySettings {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
}
