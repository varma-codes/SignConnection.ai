import { useCallback, useEffect, useState } from 'react';
import { getBrowserCapabilities } from '../services/deviceCapabilities';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPromptGlobal = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    notifyListeners();
  });
}

export function usePwaInstall() {
  const [, setTick] = useState(0);
  const [installOutcome, setInstallOutcome] = useState<
    'idle' | 'accepted' | 'dismissed'
  >('idle');

  const caps = getBrowserCapabilities();

  useEffect(() => {
    const onUpdate = () => setTick((t) => t + 1);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const canPromptInstall = Boolean(deferredPromptGlobal) && !caps.isStandalonePwa;
  const showIosInstallTip = caps.isIosSafari && !caps.isStandalonePwa;

  const triggerInstall = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    if (!deferredPromptGlobal) return 'unavailable';
    try {
      await deferredPromptGlobal.prompt();
      const choice = await deferredPromptGlobal.userChoice;
      deferredPromptGlobal = null;
      notifyListeners();
      setInstallOutcome(choice.outcome);
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  return {
    canPromptInstall,
    isStandalone: caps.isStandalonePwa,
    showIosInstallTip,
    installOutcome,
    triggerInstall,
  };
}

export function registerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!window.isSecureContext) return;
  // Skip registration during automated unit/JSDOM runs or Vite dev HMR if unsupported
  if (import.meta.env.DEV) return;

  const baseUrl = import.meta.env.BASE_URL || '/';
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${baseUrl}sw.js`, { scope: baseUrl })
      .catch(() => {
        // Ignore service worker registration errors in restricted browsers/private mode
      });
  });
}
