import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { AuthProvider } from '../context/AuthContext';
import { SpeechProvider } from '../context/SpeechContext';
import { ScanningIndicator } from '../components/ScanningIndicator';
import { GESTURE_BY_ID } from '../data/gestures';
import { listHistory } from '../services/historyStorage';
import * as mediapipeService from '../services/mediapipe';
import { makeStaticGestureLandmarks } from './landmarksFixtures';
import { LiveCommunicationPage } from '../pages/LiveCommunicationPage';

describe('ScanningIndicator UI States & Live Duplicate Prevention', () => {
  const originalMediaDevices = navigator.mediaDevices;
  const originalSpeechSynthesis = window.speechSynthesis;
  const originalUtterance = window.SpeechSynthesisUtterance;
  const originalRaf = window.requestAnimationFrame;
  const originalCancelRaf = window.cancelAnimationFrame;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: originalSpeechSynthesis,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: originalUtterance,
    });
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
    vi.restoreAllMocks();
  });

  it('renders all six required ScanningIndicator states plus unknown guidance clearly', () => {
    const thumbsUp = GESTURE_BY_ID.thumbs_up;

    const { rerender } = render(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={false}
        pipelineState="WAITING_FOR_HAND"
        detectionStatus="no_hand"
        handCount={0}
        stabilityProgress={0}
        candidateGesture={null}
        confirmedGesture={null}
        lastLatencyMs={null}
        statusMessage=""
      />,
    );
    expect(screen.getByText('Camera Ready')).toBeInTheDocument();

    rerender(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={true}
        pipelineState="DETECTING_HAND"
        detectionStatus="stabilizing"
        handCount={1}
        stabilityProgress={0.1}
        candidateGesture={null}
        confirmedGesture={null}
        lastLatencyMs={null}
        statusMessage="Detecting Hand..."
      />,
    );
    expect(screen.getByText('Detecting Hand...')).toBeInTheDocument();

    rerender(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={true}
        pipelineState="VALIDATING_GESTURE"
        detectionStatus="stabilizing"
        handCount={1}
        stabilityProgress={0.65}
        candidateGesture={thumbsUp}
        confirmedGesture={null}
        lastLatencyMs={null}
        statusMessage="Hold Thumbs Up steady (65%)"
      />,
    );
    expect(screen.getByText('Analyzing Gesture...')).toBeInTheDocument();

    rerender(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={true}
        pipelineState="GESTURE_RECOGNIZED"
        detectionStatus="confirmed"
        handCount={1}
        stabilityProgress={1}
        candidateGesture={thumbsUp}
        confirmedGesture={thumbsUp}
        lastLatencyMs={380}
        statusMessage="Confirmed: THUMBS UP"
      />,
    );
    expect(screen.getByText('Gesture Recognized!')).toBeInTheDocument();
    expect(screen.getByText(/THUMBS UP/i)).toBeInTheDocument();
    expect(screen.getByText(/Yes, everything is okay\./i)).toBeInTheDocument();

    rerender(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={true}
        pipelineState="WAITING_FOR_GESTURE_CHANGE"
        detectionStatus="cooldown"
        handCount={1}
        stabilityProgress={1}
        candidateGesture={thumbsUp}
        confirmedGesture={thumbsUp}
        lastLatencyMs={380}
        statusMessage=""
      />,
    );
    expect(
      screen.getByText('Gesture Already Recognized – Waiting for Next Gesture'),
    ).toBeInTheDocument();

    rerender(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={true}
        pipelineState="WAITING_FOR_HAND"
        detectionStatus="no_hand"
        handCount={0}
        stabilityProgress={0}
        candidateGesture={null}
        confirmedGesture={thumbsUp}
        lastLatencyMs={380}
        statusMessage=""
      />,
    );
    expect(screen.getByText('Show Your Hand to Continue')).toBeInTheDocument();

    rerender(
      <ScanningIndicator
        cameraStatus="active"
        modelStatus="ready"
        isPaused={false}
        hasSeenHandOnce={true}
        pipelineState="ANALYZING_GESTURE"
        detectionStatus="unknown"
        handCount={1}
        stabilityProgress={0}
        candidateGesture={null}
        confirmedGesture={null}
        lastLatencyMs={null}
        statusMessage="Gesture not recognized. Please try again."
      />,
    );
    expect(
      screen.getByText('Gesture Not Recognized – Please Try Again.'),
    ).toBeInTheDocument();
  });

  it('speaks and saves history exactly once while a gesture is held, then recognizes a new gesture on transition', async () => {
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

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
        enumerateDevices: vi.fn().mockResolvedValue([]),
      },
    });

    vi.spyOn(HTMLVideoElement.prototype, 'play').mockResolvedValue(undefined);
    Object.defineProperty(HTMLVideoElement.prototype, 'readyState', {
      configurable: true,
      get: () => 4,
    });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', {
      configurable: true,
      get: () => 640,
    });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', {
      configurable: true,
      get: () => 480,
    });

    let currentVideoTime = 0.03;
    Object.defineProperty(HTMLVideoElement.prototype, 'currentTime', {
      configurable: true,
      get: () => currentVideoTime,
    });

    const thumbsUp = makeStaticGestureLandmarks('thumbs_up');
    const okSign = makeStaticGestureLandmarks('ok_sign');

    let currentPose = thumbsUp;
    let rafIdSeq = 0;
    let simNow = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => simNow);
    vi.spyOn(mediapipeService, 'preloadHandLandmarker').mockImplementation(() => {});
    vi.spyOn(mediapipeService, 'getHandLandmarker').mockResolvedValue({} as never);
    vi.spyOn(mediapipeService, 'detectHandsOnVideoFrame').mockImplementation(() => {
      return { landmarks: [currentPose], worldLandmarks: [], handedness: [] } as never;
    });

    let rafCallback: FrameRequestCallback | null = null;
    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      rafCallback = cb;
      return ++rafIdSeq;
    }) as typeof window.requestAnimationFrame;
    window.cancelAnimationFrame = vi.fn();

    render(
      <AccessibilityProvider>
        <AuthProvider>
          <SpeechProvider>
            <MemoryRouter>
              <LiveCommunicationPage />
            </MemoryRouter>
          </SpeechProvider>
        </AuthProvider>
      </AccessibilityProvider>,
    );

    await waitFor(() => {
      expect(rafCallback).not.toBeNull();
    });

    // Advance 20 frames holding thumbs_up (~1.5s) -> recognized once, then waits for change
    await act(async () => {
      for (let i = 0; i < 20; i++) {
        simNow += 75;
        currentVideoTime += 0.075;
        rafCallback?.(simNow);
      }
    });

    await waitFor(() => {
      expect(
        screen.getByText('Gesture Already Recognized – Waiting for Next Gesture'),
      ).toBeInTheDocument();
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(speakMock.mock.calls[0][0].text).toBe('Yes, everything is okay.');

    const historyAfterFirst = await listHistory(null);
    expect(historyAfterFirst.records).toHaveLength(1);
    expect(historyAfterFirst.records[0].gesture_id).toBe('thumbs_up');

    // Switch hand to ok_sign without removing hand
    currentPose = okSign;
    await act(async () => {
      for (let i = 0; i < 12; i++) {
        simNow += 75;
        currentVideoTime += 0.075;
        rafCallback?.(simNow);
      }
    });

    await waitFor(() => {
      expect(
        screen.getAllByText(/Everything is good\./i).length,
      ).toBeGreaterThanOrEqual(1);
    });

    expect(speakMock).toHaveBeenCalledTimes(2);
    expect(speakMock.mock.calls[1][0].text).toBe('Everything is good.');

    const historyAfterSecond = await listHistory(null);
    expect(historyAfterSecond.records).toHaveLength(2);
    expect(historyAfterSecond.records[0].gesture_id).toBe('ok_sign');
    expect(historyAfterSecond.records[1].gesture_id).toBe('thumbs_up');
  });
});
