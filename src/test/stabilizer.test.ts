import { describe, expect, it } from 'vitest';
import { computeAdaptiveIntervalMs } from '../cv/frameLoop';
import { GestureStabilizer } from '../cv/stabilizer';
import {
  makeClosedFistLandmarks,
  makeOpenPalmLandmarks,
  makeStaticGestureLandmarks,
  makeUnsupportedHandLandmarks,
  scaleAndTranslate,
} from './landmarksFixtures';

describe('GestureStabilizer — Stability, Cooldown, Multi-Hand & Edge Guards', () => {
  it('requires multi-frame stability before confirming and triggers speech/save only once while held', () => {
    const stabilizer = new GestureStabilizer({
      requiredStableFrames: 5,
      requiredStableDurationMs: 300,
      cooldownMs: 1200,
    });
    const thumbsUp = makeStaticGestureLandmarks('thumbs_up');

    for (let i = 0; i < 4; i++) {
      const state = stabilizer.processHands([thumbsUp], i * 80);
      expect(state.status).toBe('stabilizing');
      expect(state.shouldSpeakAndSave).toBe(false);
    }

    const confirmed = stabilizer.processHands([thumbsUp], 320);
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.confirmedGesture?.id).toBe('thumbs_up');
    expect(confirmed.confirmedGesture?.message).toBe('Yes, everything is okay.');
    expect(confirmed.confirmedGesture?.symbol).toBe('👍');
    expect(confirmed.shouldSpeakAndSave).toBe(true);

    const held1 = stabilizer.processHands([thumbsUp], 400);
    const held2 = stabilizer.processHands([thumbsUp], 3000);
    expect(held1.status).toBe('cooldown');
    expect(held1.shouldSpeakAndSave).toBe(false);
    expect(held2.shouldSpeakAndSave).toBe(false);
  });

  it('allows re-triggering the same gesture after removing hand past noHandResetMs and cooldown', () => {
    const stabilizer = new GestureStabilizer({
      requiredStableFrames: 4,
      requiredStableDurationMs: 200,
      cooldownMs: 800,
      noHandResetMs: 350,
    });
    const fist = makeStaticGestureLandmarks('closed_fist');

    for (let i = 0; i < 3; i++) {
      expect(stabilizer.processHands([fist], i * 70).shouldSpeakAndSave).toBe(
        false,
      );
    }
    expect(stabilizer.processHands([fist], 210).shouldSpeakAndSave).toBe(true);

    expect(stabilizer.processHands([], 400).status).toBe('no_hand');
    expect(stabilizer.processHands([], 850).status).toBe('no_hand');

    for (let i = 0; i < 3; i++) {
      expect(
        stabilizer.processHands([fist], 1200 + i * 70).shouldSpeakAndSave,
      ).toBe(false);
    }
    const secondConfirm = stabilizer.processHands([fist], 1410);
    expect(secondConfirm.status).toBe('confirmed');
    expect(secondConfirm.confirmedGesture?.id).toBe('closed_fist');
    expect(secondConfirm.shouldSpeakAndSave).toBe(true);
  });

  it('detects waving RAISED HAND (Hello) cleanly without firing OPEN PALM (Stop) first', () => {
    const stabilizer = new GestureStabilizer({
      requiredStableFrames: 6,
      requiredStableDurationMs: 400,
    });

    const waveOffsets = [0, 0.08, 0.16, 0.07, -0.05, -0.14, -0.04, 0.09, 0.15, 0.04];
    const confirmedIds: string[] = [];

    waveOffsets.forEach((dx, idx) => {
      const state = stabilizer.processHands(
        [makeOpenPalmLandmarks(dx)],
        idx * 80,
      );
      if (state.shouldSpeakAndSave && state.confirmedGesture) {
        confirmedIds.push(state.confirmedGesture.id);
      }
    });

    expect(confirmedIds).toEqual(['raised_hand']);
  });

  it('confirms Emergency SOS pulse without triggering Open Palm or Closed Fist first', () => {
    const stabilizer = new GestureStabilizer({
      requiredStableFrames: 6,
      requiredStableDurationMs: 400,
    });

    const open = makeOpenPalmLandmarks();
    const fist = makeClosedFistLandmarks();
    const seq = [open, open, fist, fist, open, open, fist, fist, open, open];
    const confirmedIds: string[] = [];

    seq.forEach((lm, idx) => {
      const state = stabilizer.processHands([lm], idx * 130);
      if (state.shouldSpeakAndSave && state.confirmedGesture) {
        confirmedIds.push(state.confirmedGesture.id);
      }
    });

    expect(confirmedIds).toEqual(['emergency_sos']);
  });

  it('blocks confirmation and warns clearly when multiple hands are present', () => {
    const stabilizer = new GestureStabilizer();
    const handA = makeStaticGestureLandmarks('ok_sign');
    const handB = makeStaticGestureLandmarks('shaka');

    const state = stabilizer.processHands([handA, handB], 100);
    expect(state.status).toBe('multiple_hands');
    expect(state.handCount).toBe(2);
    expect(state.shouldSpeakAndSave).toBe(false);
    expect(state.message).toContain('Multiple hands detected');
  });

  it('reports unknown gesture message after grace period without speaking or saving', () => {
    const stabilizer = new GestureStabilizer({ unknownGraceMs: 300 });
    const unknownPose = makeUnsupportedHandLandmarks();

    const early = stabilizer.processHands([unknownPose], 100);
    expect(early.shouldSpeakAndSave).toBe(false);

    const late = stabilizer.processHands([unknownPose], 450);
    expect(late.status).toBe('unknown');
    expect(late.shouldSpeakAndSave).toBe(false);
    expect(late.message).toContain('Gesture not recognized');
  });

  it('respects paused mode and avoids confirming gestures while paused', () => {
    const stabilizer = new GestureStabilizer();
    const shaka = makeStaticGestureLandmarks('shaka');

    const pausedState = stabilizer.processHands([shaka], 100, { paused: true });
    expect(pausedState.status).toBe('paused');
    expect(pausedState.shouldSpeakAndSave).toBe(false);
  });

  it('recognizes default static gestures within 0.5-1s target and suppresses duplicates while held even with slight hand movement', () => {
    const stabilizer = new GestureStabilizer();
    const thumbsUp = makeStaticGestureLandmarks('thumbs_up');

    let confirmTimestamp = -1;
    let confirmLatency: number | null = null;
    let triggerCount = 0;
    let sawRecognizingState = false;
    let sawWaitingForChangeState = false;

    // Simulate 30fps stream (~33ms/frame) over 3.5 seconds while holding & shifting hand slightly
    for (let i = 0; i <= 105; i++) {
      const ts = i * 33;
      const dx = Math.sin(i * 0.25) * 0.03;
      const dy = Math.cos(i * 0.2) * 0.02;
      const scale = 1 + Math.sin(i * 0.15) * 0.06;
      const movedThumbsUp = scaleAndTranslate(thumbsUp, scale, dx, dy);

      const state = stabilizer.processHands([movedThumbsUp], ts);
      if (state.pipelineState === 'VALIDATING_GESTURE') {
        sawRecognizingState = true;
      }
      if (state.shouldSpeakAndSave) {
        triggerCount += 1;
        confirmTimestamp = ts;
        confirmLatency = state.recognitionLatencyMs;
      }
      if (state.pipelineState === 'WAITING_FOR_GESTURE_CHANGE') {
        sawWaitingForChangeState = true;
      }
    }

    expect(triggerCount).toBe(1);
    expect(confirmTimestamp).toBeGreaterThanOrEqual(250);
    expect(confirmTimestamp).toBeLessThanOrEqual(700);
    expect(confirmLatency).not.toBeNull();
    expect(confirmLatency!).toBeLessThanOrEqual(700);
    expect(sawRecognizingState).toBe(true);
    expect(sawWaitingForChangeState).toBe(true);
  });

  it('smoothly transitions across Thumbs Up -> Open Palm -> OK Sign -> Closed Fist without removing hand', () => {
    const stabilizer = new GestureStabilizer();
    const sequence: Array<'thumbs_up' | 'open_palm' | 'ok_sign' | 'closed_fist'> = [
      'thumbs_up',
      'open_palm',
      'ok_sign',
      'closed_fist',
    ];

    const confirmed: Array<{ id: string; atMs: number }> = [];
    let ts = 0;

    for (const gestureId of sequence) {
      const lm = makeStaticGestureLandmarks(gestureId);
      const startMs = ts;
      let matchedThisStep = false;

      // Feed up to 850ms (~25 frames at 33ms) per gesture without any no-hand gap
      for (let f = 0; f < 25; f++) {
        const res = stabilizer.processHands([lm], ts);
        if (res.shouldSpeakAndSave && res.confirmedGesture) {
          confirmed.push({ id: res.confirmedGesture.id, atMs: ts - startMs });
          matchedThisStep = true;
        }
        ts += 33;
      }
      expect(matchedThisStep).toBe(true);
    }

    expect(confirmed.map((c) => c.id)).toEqual(sequence);
    for (const item of confirmed) {
      expect(item.atMs).toBeLessThanOrEqual(800);
    }
  });

  it('transitions cleanly from dynamic Raised Hand wave to stationary Open Palm Stop', () => {
    const stabilizer = new GestureStabilizer();
    const confirmed: string[] = [];

    // 1. Wave left-right -> should confirm raised_hand once
    const waveOffsets = [0, 0.08, 0.16, 0.07, -0.05, -0.14, -0.04, 0.09, 0.15, 0.04];
    let ts = 0;
    for (const dx of waveOffsets) {
      const res = stabilizer.processHands([makeOpenPalmLandmarks(dx)], ts);
      if (res.shouldSpeakAndSave && res.confirmedGesture) {
        confirmed.push(res.confirmedGesture.id);
      }
      ts += 75;
    }

    // 2. Immediately stop waving and hold open palm still -> should transition to open_palm
    const steadyOpen = makeOpenPalmLandmarks(0);
    for (let i = 0; i < 20; i++) {
      const res = stabilizer.processHands([steadyOpen], ts);
      if (res.shouldSpeakAndSave && res.confirmedGesture) {
        confirmed.push(res.confirmedGesture.id);
      }
      ts += 40;
    }

    expect(confirmed).toEqual(['raised_hand', 'open_palm']);
  });

  it('resets hold lock via neutral pose change without requiring hand removal and tolerates 1-frame motion blur', () => {
    const stabilizer = new GestureStabilizer();
    const ok = makeStaticGestureLandmarks('ok_sign');
    const neutral = makeUnsupportedHandLandmarks();

    let ts = 0;
    // Frame 0..2 ok, frame 3 brief single-frame blur (neutral), frame 4..10 ok
    const blurredSeq = [ok, ok, neutral, ok, ok, ok, ok, ok, ok, ok, ok];
    const events: string[] = [];
    for (const lm of blurredSeq) {
      const res = stabilizer.processHands([lm], ts);
      if (res.shouldSpeakAndSave && res.confirmedGesture) {
        events.push(res.confirmedGesture.id);
      }
      ts += 40;
    }
    expect(events).toEqual(['ok_sign']);

    // Hold neutral pose past transitionResetMs + cooldown -> ready to re-trigger ok_sign
    for (let i = 0; i < 25; i++) {
      stabilizer.processHands([neutral], ts);
      ts += 45;
    }
    let reTriggered = false;
    for (let i = 0; i < 12; i++) {
      const res = stabilizer.processHands([ok], ts);
      if (res.shouldSpeakAndSave && res.confirmedGesture?.id === 'ok_sign') {
        reTriggered = true;
      }
      ts += 40;
    }
    expect(reTriggered).toBe(true);
  });

  it('uses adaptive intervals that throttle idle/waiting states more aggressively than active analysis', () => {
    const activeMs = computeAdaptiveIntervalMs('VALIDATING_GESTURE', 10);
    const waitingMs = computeAdaptiveIntervalMs('WAITING_FOR_HAND', 10);
    const holdMs = computeAdaptiveIntervalMs('WAITING_FOR_GESTURE_CHANGE', 10);

    expect(activeMs).toBeLessThan(waitingMs);
    expect(activeMs).toBeLessThan(holdMs);
    expect(activeMs).toBeGreaterThanOrEqual(28);
  });
});
