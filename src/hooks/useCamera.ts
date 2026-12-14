import { useCallback, useEffect, useRef, useState } from 'react';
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
          'Click the camera/lock icon in your browser address bar, select "Allow" for Camera, and then tap "Try Again".',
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
          'Connect or enable a webcam/front camera, then tap "Retry Camera".',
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
          'Close other video apps (Zoom, Meet, Teams, or Camera), then tap "Retry Camera".',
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
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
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
    }
  }, [releaseStream]);

  const startCamera = useCallback(
    async (overrideFacingMode?: 'user' | 'environment') => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setStatus('unsupported');
        setError({
          code: 'unsupported',
          title: 'Camera API is not supported',
          description:
            'Your current browser or insecure context does not support live camera access.',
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
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: targetFacing },
              width: { ideal: 640 },
              height: { ideal: 480 },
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

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch {
            // AutoPlay may settle on loadedmetadata
          }
        }

        // Detect whether multiple video input devices exist for camera switching
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (mountedRef.current) {
            setHasMultipleCameras(videoInputs.length > 1);
          }
        } catch {
          // Ignore device enumeration errors
        }

        if (mountedRef.current) {
          setStatus('active');
          setError(null);
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const classified = classifyCameraError(err);
        setStatus(classified.status);
        setError(classified.error);
      }
    },
    [releaseStream],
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
    isMirrored: facingMode === 'user',
    hasMultipleCameras,
    startCamera,
    stopCamera,
    switchCamera,
  };
}
