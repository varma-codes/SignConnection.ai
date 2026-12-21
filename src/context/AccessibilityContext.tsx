import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AccessibilitySettings } from '../types/gesture';

const STORAGE_KEY = 'aigesturetalk_a11y_v1';
const HAPTICS_STORAGE_KEY = 'aigesturetalk_haptics_v1';
export const PREFERENCES_LOCAL_CHANGED_EVENT = 'aigesturetalk:preferences-local-changed';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  highContrast: false,
  largeText: false,
  reducedMotion: false,
};

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  hapticsEnabled: boolean;
  toggleHighContrast: () => void;
  toggleLargeText: () => void;
  toggleReducedMotion: () => void;
  toggleHaptics: () => void;
  resetSettings: () => void;
  applyRemoteAccessibility: (
    nextSettings: Partial<AccessibilitySettings>,
    remoteHaptics?: boolean,
  ) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

function loadInitialSettings(): AccessibilitySettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return { ...DEFAULT_SETTINGS, reducedMotion: prefersReduced };
    }
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      highContrast: Boolean(parsed.highContrast),
      largeText: Boolean(parsed.largeText),
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialHaptics(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(loadInitialSettings);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(loadInitialHaptics);
  const skipNextSyncEmitRef = useRef(true);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('a11y-high-contrast', settings.highContrast);
    root.classList.toggle('a11y-large-text', settings.largeText);
    root.classList.toggle('a11y-reduced-motion', settings.reducedMotion);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      window.localStorage.setItem(HAPTICS_STORAGE_KEY, String(hapticsEnabled));
    } catch {
      // Ignore storage quota errors
    }

    if (skipNextSyncEmitRef.current) {
      skipNextSyncEmitRef.current = false;
      return;
    }

    window.dispatchEvent(new CustomEvent(PREFERENCES_LOCAL_CHANGED_EVENT));
  }, [hapticsEnabled, settings]);

  const applyRemoteAccessibility = useCallback(
    (nextSettings: Partial<AccessibilitySettings>, remoteHaptics?: boolean) => {
      skipNextSyncEmitRef.current = true;
      setSettings((prev) => ({
        highContrast:
          nextSettings.highContrast !== undefined
            ? Boolean(nextSettings.highContrast)
            : prev.highContrast,
        largeText:
          nextSettings.largeText !== undefined
            ? Boolean(nextSettings.largeText)
            : prev.largeText,
        reducedMotion:
          nextSettings.reducedMotion !== undefined
            ? Boolean(nextSettings.reducedMotion)
            : prev.reducedMotion,
      }));
      if (typeof remoteHaptics === 'boolean') {
        setHapticsEnabled(remoteHaptics);
      }
    },
    [],
  );

  const value: AccessibilityContextValue = {
    settings,
    hapticsEnabled,
    toggleHighContrast: () =>
      setSettings((prev) => ({ ...prev, highContrast: !prev.highContrast })),
    toggleLargeText: () =>
      setSettings((prev) => ({ ...prev, largeText: !prev.largeText })),
    toggleReducedMotion: () =>
      setSettings((prev) => ({ ...prev, reducedMotion: !prev.reducedMotion })),
    toggleHaptics: () => setHapticsEnabled((prev) => !prev),
    resetSettings: () => {
      setSettings(DEFAULT_SETTINGS);
      setHapticsEnabled(true);
    },
    applyRemoteAccessibility,
  };

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used inside AccessibilityProvider');
  }
  return ctx;
}
