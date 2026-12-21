import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  cancelActiveSpeech,
  getEnglishVoices,
  isSpeechSynthesisSupported,
  speakEnglishText,
  type SpeechOptions,
  type SpeechResult,
} from '../services/speech';
import { PREFERENCES_LOCAL_CHANGED_EVENT } from './AccessibilityContext';

const STORAGE_KEY = 'aigesturetalk_speech_v1';

const DEFAULT_SPEECH_OPTIONS: SpeechOptions = {
  muted: false,
  autoSpeak: true,
  voiceURI: null,
  rate: 1,
};

interface SpeechContextValue {
  isSupported: boolean;
  isSpeaking: boolean;
  options: SpeechOptions;
  voices: SpeechSynthesisVoice[];
  speak: (text: string, config?: { unmuteIfMuted?: boolean }) => SpeechResult;
  speakAuto: (text: string) => SpeechResult;
  stopSpeaking: () => void;
  toggleMute: () => void;
  setAutoSpeak: (enabled: boolean) => void;
  setVoiceURI: (voiceURI: string | null) => void;
  setRate: (rate: number) => void;
  unlockMobileSpeech: () => void;
  applyRemoteSpeechOptions: (next: Partial<SpeechOptions>) => void;
}

const SpeechContext = createContext<SpeechContextValue | null>(null);

function loadSpeechOptions(): SpeechOptions {
  if (typeof window === 'undefined') return DEFAULT_SPEECH_OPTIONS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SPEECH_OPTIONS;
    const parsed = JSON.parse(raw) as Partial<SpeechOptions>;
    return {
      muted: Boolean(parsed.muted),
      autoSpeak: parsed.autoSpeak ?? true,
      voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : null,
      rate:
        typeof parsed.rate === 'number' && parsed.rate >= 0.6 && parsed.rate <= 1.5
          ? parsed.rate
          : 1,
    };
  } catch {
    return DEFAULT_SPEECH_OPTIONS;
  }
}

export function SpeechProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<SpeechOptions>(loadSpeechOptions);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    getEnglishVoices(),
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSupported = isSpeechSynthesisSupported();
  const skipNextSyncEmitRef = useRef(true);
  const speechUnlockedRef = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
    } catch {
      // Ignore storage failures
    }
    if (skipNextSyncEmitRef.current) {
      skipNextSyncEmitRef.current = false;
      return;
    }
    window.dispatchEvent(new CustomEvent(PREFERENCES_LOCAL_CHANGED_EVENT));
  }, [options]);

  useEffect(() => {
    if (!isSupported) return;
    const refreshVoices = () => setVoices(getEnglishVoices());
    refreshVoices();
    window.speechSynthesis?.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      window.speechSynthesis?.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, [isSupported]);

  /**
   * Mobile browsers (iOS Safari & Android Chrome) frequently block SpeechSynthesis
   * until an utterance is triggered inside a user interaction. Calling this inside a
   * button tap warms up the browser audio session without audible output.
   */
  const unlockMobileSpeech = useCallback(() => {
    if (!isSupported || speechUnlockedRef.current) return;
    speechUnlockedRef.current = true;
    try {
      if (
        window.speechSynthesis.paused &&
        typeof window.speechSynthesis.resume === 'function'
      ) {
        window.speechSynthesis.resume();
      }
      if (!window.speechSynthesis.speaking) {
        const silent = new window.SpeechSynthesisUtterance(' ');
        silent.volume = 0;
        silent.rate = 2;
        window.speechSynthesis.speak(silent);
      }
    } catch {
      // Ignore browser speech unlock errors
    }
  }, [isSupported]);

  const speak = useCallback(
    (text: string, config: { unmuteIfMuted?: boolean } = {}): SpeechResult => {
      const effectiveMuted = config.unmuteIfMuted ? false : options.muted;
      if (config.unmuteIfMuted && options.muted) {
        setOptions((prev) => ({ ...prev, muted: false }));
      }
      return speakEnglishText(text, {
        muted: effectiveMuted,
        voiceURI: options.voiceURI,
        rate: options.rate,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [options.muted, options.rate, options.voiceURI],
  );

  const speakAuto = useCallback(
    (text: string): SpeechResult => {
      if (!options.autoSpeak || options.muted) {
        return { spoken: false, reason: options.muted ? 'muted' : 'empty' };
      }
      return speak(text);
    },
    [options.autoSpeak, options.muted, speak],
  );

  const stopSpeaking = useCallback(() => {
    cancelActiveSpeech();
    setIsSpeaking(false);
  }, []);

  const toggleMute = useCallback(() => {
    unlockMobileSpeech();
    setOptions((prev) => {
      const nextMuted = !prev.muted;
      if (nextMuted) {
        cancelActiveSpeech();
        setIsSpeaking(false);
      }
      return { ...prev, muted: nextMuted };
    });
  }, [unlockMobileSpeech]);

  const setAutoSpeak = useCallback((enabled: boolean) => {
    setOptions((prev) => ({ ...prev, autoSpeak: enabled }));
  }, []);

  const setVoiceURI = useCallback((voiceURI: string | null) => {
    setOptions((prev) => ({ ...prev, voiceURI }));
  }, []);

  const setRate = useCallback((rate: number) => {
    setOptions((prev) => ({ ...prev, rate }));
  }, []);

  const applyRemoteSpeechOptions = useCallback((next: Partial<SpeechOptions>) => {
    skipNextSyncEmitRef.current = true;
    setOptions((prev) => ({
      muted: next.muted !== undefined ? Boolean(next.muted) : prev.muted,
      autoSpeak:
        next.autoSpeak !== undefined ? Boolean(next.autoSpeak) : prev.autoSpeak,
      voiceURI:
        next.voiceURI === null || typeof next.voiceURI === 'string'
          ? next.voiceURI
          : prev.voiceURI,
      rate:
        typeof next.rate === 'number' && next.rate >= 0.6 && next.rate <= 1.5
          ? next.rate
          : prev.rate,
    }));
  }, []);

  return (
    <SpeechContext.Provider
      value={{
        isSupported,
        isSpeaking,
        options,
        voices,
        speak,
        speakAuto,
        stopSpeaking,
        toggleMute,
        setAutoSpeak,
        setVoiceURI,
        setRate,
        unlockMobileSpeech,
        applyRemoteSpeechOptions,
      }}
    >
      {children}
    </SpeechContext.Provider>
  );
}

export function useSpeech(): SpeechContextValue {
  const ctx = useContext(SpeechContext);
  if (!ctx) {
    throw new Error('useSpeech must be used inside SpeechProvider');
  }
  return ctx;
}
