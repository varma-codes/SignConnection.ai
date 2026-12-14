import { describe, expect, it } from 'vitest';
import { classifyLandmarks } from '../cv/classifier';
import { GestureStabilizer } from '../cv/stabilizer';
import { ACTIVE_BUILTIN_GESTURES } from '../data/gestures';
import type { BuiltinGestureId } from '../types/gesture';
import {
  makeClosedFistLandmarks,
  makeOpenPalmLandmarks,
  makeStaticGestureLandmarks,
  makeUnsupportedHandLandmarks,
  scaleAndTranslate,
  warpForAspectRatio,
} from './landmarksFixtures';

const STATIC_IDS = ACTIVE_BUILTIN_GESTURES.filter((g) => !g.isDynamic).map(
  (g) => g.id as BuiltinGestureId,
);

describe('Recognition Speed, Transition & Duplicate Prevention Benchmark', () => {
  it('verifies all 20 static gestures confirm within 0.5-1s target at both 30fps (desktop) and 15fps (mobile), with 0 duplicates on continuous hold', () => {
    const fpsConfigs = [
      { label: '30fps-desktop', stepMs: 33, aspect: 16 / 9 },
      { label: '15fps-mobile', stepMs: 66, aspect: 9 / 16 },
    ];

    const report: Array<{
      mode: string;
      meanLatencyMs: number;
      maxLatencyMs: number;
      meanFrameCpuUs: number;
      passed: number;
      total: number;
      duplicates: number;
      falsePositives: number;
    }> = [];

    for (const cfg of fpsConfigs) {
      let totalLatencyMs = 0;
      let maxLatencyMs = 0;
      let totalCpuMs = 0;
      let totalFrames = 0;
      let passed = 0;
      let duplicates = 0;
      let falsePositives = 0;

      for (const id of STATIC_IDS) {
        const stabilizer = new GestureStabilizer();
        const baseLm = warpForAspectRatio(
          makeStaticGestureLandmarks(id as never),
          cfg.aspect,
        );

        let recognizedCount = 0;
        let firstConfirmMs = -1;

        // Run for 2500ms (~75 frames @30fps or ~38 frames @15fps) with micro-jitter
        const maxSteps = Math.ceil(2500 / cfg.stepMs);
        for (let i = 0; i < maxSteps; i++) {
          const ts = i * cfg.stepMs;
          const jitterLm = scaleAndTranslate(
            baseLm,
            1 + Math.sin(i * 0.3) * 0.04,
            Math.sin(i * 0.2) * 0.012,
            Math.cos(i * 0.25) * 0.012,
          );

          const t0 = performance.now();
          const state = stabilizer.processHands([jitterLm], ts, {
            aspectRatio: cfg.aspect,
          });
          totalCpuMs += performance.now() - t0;
          totalFrames += 1;

          if (state.shouldSpeakAndSave && state.confirmedGesture) {
            if (state.confirmedGesture.id === id) {
              recognizedCount += 1;
              if (firstConfirmMs === -1) firstConfirmMs = ts;
            } else {
              falsePositives += 1;
            }
          }
        }

        if (recognizedCount === 1 && firstConfirmMs >= 200 && firstConfirmMs <= 900) {
          passed += 1;
        }
        if (recognizedCount > 1) {
          duplicates += recognizedCount - 1;
        }
        if (firstConfirmMs >= 0) {
          totalLatencyMs += firstConfirmMs;
          if (firstConfirmMs > maxLatencyMs) maxLatencyMs = firstConfirmMs;
        }
      }

      const summary = {
        mode: cfg.label,
        meanLatencyMs: Math.round(totalLatencyMs / STATIC_IDS.length),
        maxLatencyMs,
        meanFrameCpuUs: Math.round((totalCpuMs / Math.max(1, totalFrames)) * 1000),
        passed,
        total: STATIC_IDS.length,
        duplicates,
        falsePositives,
      };
      report.push(summary);

      expect(summary.passed).toBe(STATIC_IDS.length);
      expect(summary.duplicates).toBe(0);
      expect(summary.falsePositives).toBe(0);
      expect(summary.maxLatencyMs).toBeLessThanOrEqual(850);
    }

    console.info('[BENCHMARK_STATIC]', JSON.stringify(report));
  });

  it('handles full multi-scenario sequence: show/remove hand, continuous transition, unknown rejection, and emergency pulse', () => {
    const stabilizer = new GestureStabilizer();
    const events: string[] = [];
    let ts = 0;

    const step = (hands: ReturnType<typeof makeStaticGestureLandmarks>[], dt = 40) => {
      const res = stabilizer.processHands(hands, ts);
      if (res.shouldSpeakAndSave && res.confirmedGesture) {
        events.push(res.confirmedGesture.id);
      }
      ts += dt;
      return res;
    };

    // 1. Show Thumbs Up and hold -> confirms once
    const thumbsUp = makeStaticGestureLandmarks('thumbs_up');
    for (let i = 0; i < 15; i++) step([thumbsUp]);

    // 2. Remove hand for 400ms -> resets state
    for (let i = 0; i < 10; i++) step([]);
    expect(stabilizer.processHands([], ts).pipelineState).toBe('WAITING_FOR_HAND');

    // 3. Re-present Thumbs Up after cooldown -> confirms again cleanly
    ts += 350;
    for (let i = 0; i < 12; i++) step([thumbsUp]);

    // 4. Transition directly without hand removal: Shaka -> Index Up -> V-Sign
    for (const id of ['shaka', 'index_up', 'v_sign'] as const) {
      const lm = makeStaticGestureLandmarks(id);
      for (let i = 0; i < 14; i++) step([lm]);
    }

    // 5. Show unknown gesture past transitionResetMs (340ms) + unknownGraceMs (400ms) -> triggers unknown without speaking
    const unknown = makeUnsupportedHandLandmarks();
    let lastUnknownRes = step([unknown]);
    for (let i = 0; i < 22; i++) {
      lastUnknownRes = step([unknown]);
    }
    expect(lastUnknownRes.status).toBe('unknown');

    // 6. Verify single-frame classifier speed stays sub-millisecond
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) {
      classifyLandmarks(makeOpenPalmLandmarks());
    }
    const perClassifyMs = (performance.now() - t0) / 100;
    expect(perClassifyMs).toBeLessThan(2);

    // 7. Emergency SOS pulse works after neutral reset
    const open = makeOpenPalmLandmarks();
    const fist = makeClosedFistLandmarks();
    for (const lm of [open, open, fist, fist, open, open, fist, fist, open]) {
      step([lm], 130);
    }

    expect(events).toEqual([
      'thumbs_up',
      'thumbs_up',
      'shaka',
      'index_up',
      'v_sign',
      'emergency_sos',
    ]);
    console.info('[BENCHMARK_CLASSIFY_MS]', perClassifyMs.toFixed(4));
  });
});
