import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isSpeechSynthesisSupported,
  resolveEnglishVoice,
  speakEnglishText,
} from '../services/speech';

describe('Web Speech TTS Engine', () => {
  const originalSpeechSynthesis = window.speechSynthesis;
  const originalUtterance = window.SpeechSynthesisUtterance;

  afterEach(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: originalSpeechSynthesis,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: originalUtterance,
    });
    vi.restoreAllMocks();
  });

  it('handles unavailable SpeechSynthesis safely without throwing', () => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: undefined,
    });
    expect(isSpeechSynthesisSupported()).toBe(false);
    const res = speakEnglishText('Yes, everything is okay.');
    expect(res).toEqual({ spoken: false, reason: 'unsupported' });
  });

  it('respects mute state and avoids speaking when muted', () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: speakMock,
        cancel: cancelMock,
        getVoices: () => [],
      },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        volume = 1;
        voice: SpeechSynthesisVoice | null = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    });

    const mutedRes = speakEnglishText('Hello!', { muted: true });
    expect(mutedRes).toEqual({ spoken: false, reason: 'muted' });
    expect(speakMock).not.toHaveBeenCalled();

    const okRes = speakEnglishText('Hello!', { muted: false });
    expect(okRes).toEqual({ spoken: true });
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
  });

  it('prioritizes en-US / English voices appropriately', () => {
    const voices = [
      { name: 'UK English', lang: 'en-GB', voiceURI: 'uk', default: false },
      { name: 'US English', lang: 'en-US', voiceURI: 'us', default: true },
    ] as unknown as SpeechSynthesisVoice[];

    expect(resolveEnglishVoice(voices, null)?.voiceURI).toBe('us');
    expect(resolveEnglishVoice(voices, 'uk')?.voiceURI).toBe('uk');
  });
});
