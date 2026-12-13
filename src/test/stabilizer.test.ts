import { describe, expect, it } from 'vitest';
import { GestureStabilizer } from '../cv/stabilizer';
import {
  makeClosedFistLandmarks,
  makeOpenPalmLandmarks,
  makeStaticGestureLandmarks,
  makeUnsupportedHandLandmarks,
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
});
