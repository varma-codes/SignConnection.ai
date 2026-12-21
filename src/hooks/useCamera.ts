import { useCallback, useEffect, useRef, useState } from 'react';
import {
  detectOrientation,
  type CameraPermissionState,
} from '../services/deviceCapabilities';
import type { CameraStatus } from '../types/gesture';

export interface CameraErrorInfo {
  code: 'denied' | 'unavailable' | 'unsupported' | 'error';
  title: string;
  description: string;
  recoveryTip: string;
}

interface UseCameraOptions {
  autoStart?: boolean;
  initialFacingMode?: 'user' | 'environment';
}

function classifyCameraError(err: unknown): {
  status: CameraStatus;
  error: CameraErrorInfo;
} {
  const name = err instanceof DOMException ? err.name : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      status: 'denied',
      error: {
        code: 'denied',
        title: 'Camera permission was denied',
        description:
          'AI GestureTalk needs camera access to see your hand gestures locally in your browser. No video is ever recorded or uploaded.',
        recoveryTip:
          'Tap the lock/camera icon in your browser address bar, select "Allow" for Camera, and then tap "Allow & Start Camera".',
      },
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      status: 'unavailable',
      error: {
        code: 'unavailable',
        title: 'No camera detected',
        description:
          'We could not find a working camera connected to this device.',
        recoveryTip:
          'Connect or enable a webcam or phone camera, then tap "Start Camera".',
      },
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      status: 'unavailable',
      error: {
        code: 'unavailable',
        title: 'Camera is busy or unavailable',
        description:
          'Another application or browser tab may currently be using your camera.',
        recoveryTip:
          'Close other video apps (Zoom, Meet, Teams, or Camera), then tap "Start Camera".',
      },
    };
  }

  if (name === 'SecurityError') {
    return {
      status: 'unsupported',
      error: {
        code: 'unsupported',
        title: 'HTTPS is required for camera access',
        description:
          'Mobile and desktop browsers block camera access on insecure HTTP connections.',
        recoveryTip:
          'Open AI GestureTalk using HTTPS (or localhost for local development).',
      },
    };
  }

  return {
    status: 'error',
    error: {
      code: 'error',
      title: 'Could not start camera',
      description:
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while starting your camera.',
      recoveryTip:
        'Check your browser camera settings or refresh the page and allow camera access.',
    },
  };
}

export function useCamera(options: UseCameraOptions = {}) {
  const { autoStart = false, initialFacingMode = 'user' } = options;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const facingModeRef = useRef<'user' | 'environment'>(initialFacingMode);
  const hasAutoStartedRef = useRef(false);

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<CameraErrorInfo | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(
    initialFacingMode,
  );
  const [actualFacingMode, setActualFacingMode] = useState<'user' | 'environment'>(
    initialFacingMode,
  );
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [permissionState, setPermissionState] =
    useState<CameraPermissionState>('unknown');
  const [videoDimensions, setVideoDimensions] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    releaseStream();
    if (mountedRef.current) {
      setStatus('stopped');
      setError(null);
      setVideoDimensions({ width: 0, height: 0 });
    }
  }, [releaseStream]);

  const refreshVideoInputs = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.enumerateDevices !== 'function'
    ) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      if (mountedRef.current) {
        setHasMultipleCameras(videoInputs.length > 1);
      }
    } catch {
      // Ignore device enumeration errors
    }
  }, []);

  const startCamera = useCallback(
    async (overrideFacingMode?: 'user' | 'environment', retryBusyCount = 0) => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        const insecure =
          typeof window !== 'undefined' && window.isSecureContext === false;
        setStatus('unsupported');
        setError({
          code: 'unsupported',
          title: 'Camera API is not supported',
          description: insecure
            ? 'Camera access requires a secure HTTPS connection on mobile and desktop browsers.'
            : 'Your current browser or insecure context does not support live camera access.',
          recoveryTip:
            'Please open AI GestureTalk over HTTPS (or localhost) in a modern browser such as Chrome, Safari, Edge, or Firefox.',
        });
        return;
      }

      const targetFacing = overrideFacingMode ?? facingModeRef.current;
      releaseStream();
      setStatus('requesting');
      setError(null);

      try {
        const isPortrait = detectOrientation() === 'portrait';
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: targetFacing },
              width: { ideal: isPortrait ? 480 : 640 },
              height: { ideal: isPortrait ? 640 : 480 },
              frameRate: { ideal: 30, max: 30 },
            },
            audio: false,
          });
        } catch (constraintErr) {
          if (
            constraintErr instanceof DOMException &&
            (constraintErr.name === 'OverconstrainedError' ||
              constraintErr.name === 'ConstraintNotSatisfiedError')
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw constraintErr;
          }
        }

        if (!mountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const primaryTrack =
          typeof stream.getVideoTracks === 'function'
            ? stream.getVideoTracks()[0]
            : typeof stream.getTracks === 'function'
              ? stream.getTracks()[0]
              : undefined;
        const trackFacing =
          typeof primaryTrack?.getSettings === 'function'
            ? primaryTrack.getSettings().facingMode
            : undefined;
        const resolvedFacing: 'user' | 'environment' =
          trackFacing === 'environment'
            ? 'environment'
            : trackFacing === 'user'
              ? 'user'
              : targetFacing;

        setActualFacingMode(resolvedFacing);
        setPermissionState('granted');

        if (primaryTrack) {
          primaryTrack.onended = () => {
            if (!mountedRef.current) return;
            if (streamRef.current === stream) {
              streamRef.current = null;
              setStatus('stopped');
            }
          };
        }

        streamRef.current = stream;
        if (videoRef.current) {
          const videoEl = videoRef.current;
          videoEl.srcObject = stream;
          const syncDimensions = () => {
            if (mountedRef.current && videoEl.videoWidth > 0) {
              setVideoDimensions({
                width: videoEl.videoWidth,
                height: videoEl.videoHeight,
              });
            }
          };
          videoEl.onloadedmetadata = syncDimensions;
          videoEl.onresize = syncDimensions;
          try {
            await videoEl.play();
            syncDimensions();
          } catch {
            // AutoPlay may settle on loadedmetadata
          }
        }

        await refreshVideoInputs();

        if (mountedRef.current) {
          setStatus('active');
          setError(null);
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const errName = err instanceof DOMException ? err.name : '';
        if (
          retryBusyCount < 1 &&
          (errName === 'NotReadableError' || errName === 'TrackStartError')
        ) {
          // Hardware cameras (especially on Android & Windows Edge) can briefly hold
          // a release lock for ~200ms right after lens switch or route transitions.
          await new Promise((resolve) => setTimeout(resolve, 300));
          if (mountedRef.current) {
            await startCamera(targetFacing, retryBusyCount + 1);
          }
          return;
        }
        const classified = classifyCameraError(err);
        if (classified.status === 'denied') {
          setPermissionState('denied');
        }
        setStatus(classified.status);
        setError(classified.error);
      }
    },
    [refreshVideoInputs, releaseStream],
  );

  const switchCamera = useCallback(async () => {
    const nextMode = facingModeRef.current === 'user' ? 'environment' : 'user';
    facingModeRef.current = nextMode;
    setFacingMode(nextMode);
    if (status === 'active') {
      await startCamera(nextMode);
    }
  }, [startCamera, status]);

  useEffect(() => {
    const mediaDevices =
      typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    mediaDevices?.addEventListener?.('devicechange', refreshVideoInputs);
    return () => {
      mediaDevices?.removeEventListener?.('devicechange', refreshVideoInputs);
    };
  }, [refreshVideoInputs]);

  // Resume video playback cleanly when returning from mobile background tab / lock screen
  useEffect(() => {
    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        streamRef.current &&
        videoRef.current &&
        videoRef.current.paused
      ) {
        void videoRef.current.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseStream();
    };
  }, [releaseStream]);

  useEffect(() => {
    if (autoStart && !hasAutoStartedRef.current) {
      hasAutoStartedRef.current = true;
      void startCamera();
    }
  }, [autoStart, startCamera]);

  return {
    videoRef,
    status,
    error,
    facingMode,
    actualFacingMode,
    isMirrored: actualFacingMode === 'user',
    hasMultipleCameras,
    permissionState,
    videoDimensions,
    startCamera,
    stopCamera,
    switchCamera,
  };
}
