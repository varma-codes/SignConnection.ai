import { useCallback, useEffect, useState, type RefObject } from 'react';

export interface BrowserCapabilities {
  isSecureContext: boolean;
  cameraSupported: boolean;
  speechSupported: boolean;
  vibrationSupported: boolean;
  fullscreenSupported: boolean;
  orientationSupported: boolean;
  orientationLockSupported: boolean;
  serviceWorkerSupported: boolean;
  isIosSafari: boolean;
  isStandalonePwa: boolean;
}

export type CameraPermissionState = 'granted' | 'denied' | 'prompt' | 'unknown';

export function getBrowserCapabilities(): BrowserCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isSecureContext: true,
      cameraSupported: false,
      speechSupported: false,
      vibrationSupported: false,
      fullscreenSupported: false,
      orientationSupported: false,
      orientationLockSupported: false,
      serviceWorkerSupported: false,
      isIosSafari: false,
      isStandalonePwa: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome/i.test(ua);

  const doc = document as Document & {
    webkitFullscreenEnabled?: boolean;
  };
  const elProto =
    typeof HTMLElement !== 'undefined'
      ? (HTMLElement.prototype as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      : undefined;

  const fullscreenSupported = Boolean(
    doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      elProto?.requestFullscreen ||
      elProto?.webkitRequestFullscreen,
  );

  const isStandalonePwa =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

  return {
    isSecureContext: window.isSecureContext !== false,
    cameraSupported: Boolean(
      navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function',
    ),
    speechSupported:
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance !== 'undefined',
    vibrationSupported: typeof navigator.vibrate === 'function',
    fullscreenSupported,
    orientationSupported:
      typeof window.screen !== 'undefined' &&
      (Boolean(window.screen.orientation) ||
        typeof window.matchMedia === 'function'),
    orientationLockSupported: Boolean(
      typeof window.screen !== 'undefined' &&
        window.screen.orientation &&
        typeof window.screen.orientation.lock === 'function',
    ),
    serviceWorkerSupported: 'serviceWorker' in navigator,
    isIosSafari: isIos && isSafari,
    isStandalonePwa,
  };
}

export async function queryCameraPermissionState(): Promise<CameraPermissionState> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'camera' as PermissionName,
    });
    if (
      status.state === 'granted' ||
      status.state === 'denied' ||
      status.state === 'prompt'
    ) {
      return status.state;
    }
    return 'unknown';
  } catch {
    // Safari and some Firefox versions throw for 'camera' permission queries
    return 'unknown';
  }
}

export function triggerHapticFeedback(
  enabled: boolean,
  pattern: number | number[] = 35,
): { supported: boolean; triggered: boolean } {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate !== 'function'
  ) {
    return { supported: false, triggered: false };
  }
  if (!enabled) {
    return { supported: true, triggered: false };
  }
  try {
    const ok = navigator.vibrate(pattern);
    return { supported: true, triggered: Boolean(ok) };
  } catch {
    return { supported: true, triggered: false };
  }
}

export function detectOrientation(): 'portrait' | 'landscape' {
  if (typeof window === 'undefined') return 'landscape';
  if (window.screen?.orientation?.type) {
    return window.screen.orientation.type.startsWith('portrait')
      ? 'portrait'
      : 'landscape';
  }
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(orientation: portrait)').matches
      ? 'portrait'
      : 'landscape';
  }
  return window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape';
}

export function useScreenOrientation(): {
  orientation: 'portrait' | 'landscape';
  isPortrait: boolean;
} {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(() =>
    detectOrientation(),
  );

  useEffect(() => {
    const update = () => setOrientation(detectOrientation());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.screen?.orientation?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.screen?.orientation?.removeEventListener?.('change', update);
    };
  }, []);

  return {
    orientation,
    isPortrait: orientation === 'portrait',
  };
}

export function useFullscreen(containerRef: RefObject<HTMLElement | null>) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isExpandedMode, setIsExpandedMode] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);

  useEffect(() => {
    const onFullscreenChange = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      const active = Boolean(
        document.fullscreenElement || doc.webkitFullscreenElement,
      );
      setIsNativeFullscreen(active);
      if (!active) {
        setIsExpandedMode(false);
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    setFullscreenNotice(null);
    const el = containerRef.current as
      | (HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (isNativeFullscreen) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        setIsNativeFullscreen(false);
      }
      setIsExpandedMode(false);
      return;
    }

    if (isExpandedMode) {
      setIsExpandedMode(false);
      return;
    }

    if (el) {
      try {
        if (typeof el.requestFullscreen === 'function') {
          await el.requestFullscreen();
          return;
        }
        if (typeof el.webkitRequestFullscreen === 'function') {
          await el.webkitRequestFullscreen();
          return;
        }
      } catch {
        // Fall through to responsive expanded theater viewport (e.g. iOS Safari)
      }
    }

    setIsExpandedMode(true);
    setFullscreenNotice(
      'Native fullscreen is unavailable on this browser; switched to expanded view.',
    );
  }, [containerRef, isExpandedMode, isNativeFullscreen]);

  const exitExpanded = useCallback(async () => {
    if (isNativeFullscreen) {
      try {
        await document.exitFullscreen?.();
      } catch {
        // Ignore
      }
    }
    setIsExpandedMode(false);
  }, [isNativeFullscreen]);

  return {
    isFullscreen: isNativeFullscreen || isExpandedMode,
    isExpandedMode,
    isNativeFullscreen,
    fullscreenNotice,
    clearFullscreenNotice: () => setFullscreenNotice(null),
    toggleFullscreen,
    exitExpanded,
  };
}
