export interface SpeechOptions {
  muted: boolean;
  autoSpeak: boolean;
  voiceURI: string | null;
  rate: number;
}

export interface SpeechResult {
  spoken: boolean;
  reason?: 'unsupported' | 'muted' | 'empty' | 'error';
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => {
      // Prefer en-US / en-GB and local/default voices first
      const aPreferred = a.lang.toLowerCase() === 'en-us' ? 0 : 1;
      const bPreferred = b.lang.toLowerCase() === 'en-us' ? 0 : 1;
      if (aPreferred !== bPreferred) return aPreferred - bPreferred;
      if (a.default !== b.default) return a.default ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export function resolveEnglishVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI: string | null,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-us' && v.default) ||
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
    voices[0]
  );
}

export function cancelActiveSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel errors
  }
}

export function speakEnglishText(
  text: string,
  options: {
    muted?: boolean;
    voiceURI?: string | null;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
): SpeechResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { spoken: false, reason: 'empty' };
  }
  if (!isSpeechSynthesisSupported()) {
    return { spoken: false, reason: 'unsupported' };
  }
  if (options.muted) {
    return { spoken: false, reason: 'muted' };
  }

  try {
    // Prevent overlapping speech by cancelling any active or queued utterances
    window.speechSynthesis.cancel();
    if (
      window.speechSynthesis.paused &&
      typeof window.speechSynthesis.resume === 'function'
    ) {
      window.speechSynthesis.resume();
    }

    const utterance = new window.SpeechSynthesisUtterance(trimmed);
    const englishVoices = getEnglishVoices();
    const chosenVoice = resolveEnglishVoice(
      englishVoices,
      options.voiceURI ?? null,
    );

    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = 'en-US';
    }

    utterance.rate = options.rate ?? 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onError?.();

    window.speechSynthesis.speak(utterance);
    return { spoken: true };
  } catch {
    options.onError?.();
    return { spoken: false, reason: 'error' };
  }
}
