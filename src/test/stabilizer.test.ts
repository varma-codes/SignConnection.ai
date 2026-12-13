import { describe, expect, it } from 'vitest';
import { GestureStabilizer } from '../cv/stabilizer';
import {
  makeOpenPalmLandmarks,
  makeStaticGestureLandmarks,
  makeUncertainPeaceSignLandmarks,
} from './landmarksFixtures';

describe('GestureStabilizer — Stability, Cooldown, Multi-Hand & Edge Guards', () => {
  it('requires multi-frame stability before confirming and triggers speech/save only once while held', () => {
    const stabilizer = new GestureStabilizer({
      requiredStableFrames: 5,
      requiredStableDurationMs: 300,
      cooldownMs: 1200,
    });
    const thumbsUp = makeStaticGestureLandmarks('thumbs_up');

    // First 4 frames (< 300ms / < 5 frames) should stabilize without confirming
    for (let i = 0; i < 4; i++) {
      const state = stabilizer.processHands([thumbsUp], i * 80);
      expect(state.status).toBe('stabilizing');
      expect(state.shouldSpeakAndSave).toBe(false);
    }

    // 5th frame at 320ms confirms THUMBS UP
    const confirmed = stabilizer.processHands([thumbsUp], 320);
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.confirmedGesture?.id).toBe('thumbs_up');
    expect(confirmed.confirmedGesture?.message).toBe('Yes, everything is okay.');
    expect(confirmed.confirmedGesture?.symbol).toBe('👍');
    expect(confirmed.shouldSpeakAndSave).toBe(true);

    // Continuing to hold the exact same gesture must NOT repeat speech or history saves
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

    // Confirm once (frames 0..2 stabilize at 0, 70, 140ms; frame 3 at 210ms confirms)
    for (let i = 0; i < 3; i++) {
      expect(stabilizer.processHands([fist], i * 70).shouldSpeakAndSave).toBe(
        false,
      );
    }
    expect(stabilizer.processHands([fist], 210).shouldSpeakAndSave).toBe(true);

    // Lower hand for 450ms and wait beyond cooldown
    expect(stabilizer.processHands([], 400).status).toBe('no_hand');
    expect(stabilizer.processHands([], 850).status).toBe('no_hand');

    // Show fist again after 1200ms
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
    const unknownPose = makeUncertainPeaceSignLandmarks();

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
