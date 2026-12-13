import type {
  GestureDefinition,
  GestureTestSummary,
  LandmarkPoint,
} from '../types/gesture';
import { GestureStabilizer } from './stabilizer';
import { classifyLandmarks, scoreGestureDefinition, ZERO_TEMPORAL } from './classifier';
import { extractFingerAnalysis } from './geometry';

function makeBaseHand(): LandmarkPoint[] {
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.72,
    z: 0,
  }));
  pts[0] = { x: 0.5, y: 0.75, z: 0 };
  pts[1] = { x: 0.44, y: 0.7, z: -0.02 };
  pts[2] = { x: 0.4, y: 0.63, z: -0.03 };
  pts[5] = { x: 0.43, y: 0.53, z: 0 };
  pts[9] = { x: 0.49, y: 0.51, z: 0 };
  pts[13] = { x: 0.55, y: 0.53, z: 0 };
  pts[17] = { x: 0.6, y: 0.56, z: 0 };
  return pts;
}

function applyExtended(
  pts: LandmarkPoint[],
  mcpIdx: number,
  dx: number,
  dy: number,
): void {
  const m = pts[mcpIdx];
  pts[mcpIdx + 1] = { x: m.x + dx, y: m.y + dy, z: m.z };
  pts[mcpIdx + 2] = { x: m.x + dx * 1.75, y: m.y + dy * 1.75, z: m.z };
  pts[mcpIdx + 3] = { x: m.x + dx * 2.45, y: m.y + dy * 2.45, z: m.z };
}

function applyFolded(pts: LandmarkPoint[], mcpIdx: number): void {
  const m = pts[mcpIdx];
  pts[mcpIdx + 1] = { x: m.x, y: m.y - 0.03, z: -0.05 };
  pts[mcpIdx + 2] = { x: m.x, y: m.y + 0.04, z: -0.06 };
  pts[mcpIdx + 3] = { x: m.x, y: m.y + 0.09, z: -0.03 };
}

/**
 * Generates an anatomical 21-point hand landmark pose matching a GestureDefinition's
 * declarative landmarkConditions for automated validation & Admin pre-publish testing.
 */
export function synthesizePoseFromConditions(
  gesture: GestureDefinition,
  options: { scale?: number; shiftX?: number; shiftY?: number; mirrored?: boolean } = {},
): LandmarkPoint[] {
  const cond = gesture.landmarkConditions;

  // Handle sideways-oriented thumb-up / thumb-down cleanly
  if (
    cond.thumb.state === 'extended' &&
    (cond.thumb.direction === 'up' || cond.thumb.direction === 'down') &&
    cond.index.state === 'folded' &&
    cond.middle.state === 'folded' &&
    cond.ring.state === 'folded' &&
    cond.pinky.state === 'folded'
  ) {
    const isDown = cond.thumb.direction === 'down';
    const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
      x: 0.5,
      y: 0.5,
      z: 0,
    }));
    pts[0] = { x: 0.4, y: isDown ? 0.38 : 0.62, z: 0 };
    pts[1] = { x: 0.46, y: isDown ? 0.46 : 0.53, z: -0.02 };
    pts[2] = { x: 0.49, y: isDown ? 0.55 : 0.44, z: -0.02 };
    pts[3] = { x: 0.5, y: isDown ? 0.65 : 0.34, z: -0.02 };
    pts[4] = { x: 0.5, y: isDown ? 0.76 : 0.24, z: -0.02 };
    const knuckleYs = isDown
      ? [0.49, 0.43, 0.37, 0.31]
      : [0.51, 0.57, 0.63, 0.69];
    [5, 9, 13, 17].forEach((mcp, idx) => {
      const y = knuckleYs[idx];
      pts[mcp] = { x: 0.58, y, z: 0 };
      pts[mcp + 1] = { x: 0.65, y, z: -0.03 };
      pts[mcp + 2] = { x: 0.59, y: y + (isDown ? -0.015 : 0.015), z: -0.05 };
      pts[mcp + 3] = { x: 0.53, y: y + (isDown ? -0.01 : 0.01), z: -0.04 };
    });
    return transformSample(pts, options);
  }

  const pts = makeBaseHand();

  // Inverted open palm (fingers pointing downward)
  if (cond.palmUprightMax !== undefined && cond.palmUprightMax < 0) {
    pts[0] = { x: 0.5, y: 0.25, z: 0 };
    pts[1] = { x: 0.44, y: 0.3, z: -0.02 };
    pts[2] = { x: 0.4, y: 0.37, z: -0.03 };
    pts[3] = { x: 0.34, y: 0.44, z: -0.03 };
    pts[4] = { x: 0.29, y: 0.51, z: -0.04 };
    pts[5] = { x: 0.43, y: 0.47, z: 0 };
    pts[9] = { x: 0.49, y: 0.49, z: 0 };
    pts[13] = { x: 0.55, y: 0.47, z: 0 };
    pts[17] = { x: 0.6, y: 0.44, z: 0 };
    applyExtended(pts, 5, -0.02, 0.08);
    applyExtended(pts, 9, 0, 0.09);
    applyExtended(pts, 13, 0.02, 0.085);
    applyExtended(pts, 17, 0.035, 0.07);
    return transformSample(pts, options);
  }

  // Pinch contact poses (OK Sign or Pinch Sorry)
  if (cond.thumbIndexPinchMax !== undefined && cond.thumbIndexPinchMax <= 0.5) {
    pts[3] = { x: 0.39, y: 0.54, z: -0.03 };
    pts[4] = { x: 0.42, y: 0.47, z: -0.04 };
    pts[6] = { x: 0.4, y: 0.45, z: -0.02 };
    pts[7] = { x: 0.4, y: 0.42, z: -0.03 };
    pts[8] = { x: 0.425, y: 0.465, z: -0.04 };
  } else if (cond.thumb.state === 'extended' || cond.thumb.state === 'any') {
    pts[3] = { x: 0.31, y: 0.56, z: -0.03 };
    pts[4] = { x: 0.23, y: 0.49, z: -0.03 };
  } else {
    // Thumb folded snugly into palm center
    pts[2] = { x: 0.43, y: 0.61, z: -0.04 };
    pts[3] = { x: 0.48, y: 0.57, z: -0.05 };
    pts[4] = { x: 0.53, y: 0.55, z: -0.05 };
  }

  // Index finger
  if (cond.thumbIndexPinchMax === undefined || cond.thumbIndexPinchMax > 0.5) {
    if (cond.index.state === 'folded') {
      applyFolded(pts, 5);
    } else if (cond.index.direction === 'left') {
      applyExtended(pts, 5, -0.09, 0);
    } else if (cond.index.direction === 'right') {
      applyExtended(pts, 5, 0.09, 0);
    } else if (cond.index.direction === 'down') {
      // Lower wrist & curl rest down so index points cleanly down
      pts[0] = { x: 0.5, y: 0.3, z: 0 };
      pts[1] = { x: 0.45, y: 0.36, z: -0.02 };
      pts[2] = { x: 0.45, y: 0.43, z: -0.04 };
      pts[3] = { x: 0.49, y: 0.46, z: -0.05 };
      pts[4] = { x: 0.53, y: 0.48, z: -0.05 };
      pts[5] = { x: 0.44, y: 0.52, z: 0 };
      pts[9] = { x: 0.49, y: 0.53, z: 0 };
      pts[13] = { x: 0.55, y: 0.51, z: 0 };
      pts[17] = { x: 0.6, y: 0.48, z: 0 };
      applyExtended(pts, 5, 0, 0.09);
      [9, 13, 17].forEach((m) => {
        pts[m + 1] = { x: pts[m].x, y: pts[m].y + 0.03, z: -0.05 };
        pts[m + 2] = { x: pts[m].x, y: pts[m].y - 0.04, z: -0.06 };
        pts[m + 3] = { x: pts[m].x, y: pts[m].y - 0.09, z: -0.03 };
      });
      return transformSample(pts, options);
    } else {
      applyExtended(pts, 5, -0.025, -0.085);
    }
  }

  // Middle, Ring, Pinky
  if (cond.middle.state === 'folded') applyFolded(pts, 9);
  else applyExtended(pts, 9, 0.01, -0.09);

  if (cond.ring.state === 'folded') applyFolded(pts, 13);
  else applyExtended(pts, 13, 0.025, -0.085);

  if (cond.pinky.state === 'folded') applyFolded(pts, 17);
  else applyExtended(pts, 17, 0.045, -0.07);

  return transformSample(pts, options);
}

function transformSample(
  landmarks: LandmarkPoint[],
  options: { scale?: number; shiftX?: number; shiftY?: number; mirrored?: boolean },
): LandmarkPoint[] {
  const anchor = landmarks[0];
  const scale = options.scale ?? 1;
  const sx = options.shiftX ?? 0;
  const sy = options.shiftY ?? 0;
  return landmarks.map((pt) => {
    const scaled = {
      x: anchor.x + (pt.x - anchor.x) * scale + sx,
      y: anchor.y + (pt.y - anchor.y) * scale + sy,
      z: pt.z * scale,
    };
    return options.mirrored ? { ...scaled, x: 1 - scaled.x } : scaled;
  });
}

function runDynamicValidationSequence(
  gesture: GestureDefinition,
  allActive: GestureDefinition[],
): { passed: number; total: number; latencies: number[]; falsePositives: number } {
  const stabilizer = new GestureStabilizer({
    requiredStableFrames: 6,
    requiredStableDurationMs: 400,
  });
  const motion = gesture.temporalConditions?.motionType;
  let passed = 0;
  let falsePositives = 0;
  const latencies: number[] = [];

  const testPool: GestureDefinition[] = allActive.some((g) => g.id === gesture.id)
    ? allActive
    : [...allActive, { ...gesture, active: true, testingStatus: 'verified' as const }];

  const totalTrials = 4;
  for (let trial = 0; trial < totalTrials; trial++) {
    stabilizer.reset();
    const scale = trial === 1 ? 0.75 : trial === 2 ? 1.25 : 1;
    const t0 = performance.now();
    let matched = false;

    const pushFrame = (lm: LandmarkPoint[], ts: number) => {
      const res = stabilizer.processHands([lm], ts, {
        aspectRatio: 1,
        mirrored: false,
        gestures: testPool,
      });
      if (res.shouldSpeakAndSave && res.confirmedGesture) {
        if (res.confirmedGesture.id === gesture.id) {
          matched = true;
        } else {
          falsePositives += 1;
        }
      }
    };

    if (motion === 'wave_x') {
      const offsets = [0, 0.08, 0.16, 0.06, -0.06, -0.14, -0.04, 0.09, 0.15, 0.05];
      offsets.forEach((dx, idx) =>
        pushFrame(
          synthesizePoseFromConditions(gesture, { scale, shiftX: dx }),
          idx * 80,
        ),
      );
    } else if (motion === 'swipe_up') {
      const dys = [0.16, 0.08, 0.0, -0.09, -0.18, -0.26, -0.32, -0.36];
      dys.forEach((dy, idx) =>
        pushFrame(
          synthesizePoseFromConditions(gesture, { scale, shiftY: dy }),
          idx * 70,
        ),
      );
    } else if (motion === 'swipe_down') {
      const dys = [-0.16, -0.08, 0.0, 0.09, 0.18, 0.26, 0.32, 0.36];
      dys.forEach((dy, idx) =>
        pushFrame(
          synthesizePoseFromConditions(gesture, { scale, shiftY: dy }),
          idx * 70,
        ),
      );
    } else if (motion === 'palm_push') {
      const scales = [0.82, 0.85, 0.92, 1.02, 1.12, 1.22, 1.3, 1.35];
      scales.forEach((s, idx) =>
        pushFrame(
          synthesizePoseFromConditions(gesture, { scale: s * scale }),
          idx * 80,
        ),
      );
    } else if (motion === 'open_close_pulse') {
      const openLm = transformSample(makeOpenHandForPulse(), { scale });
      const fistLm = transformSample(makeClosedFistForPulse(), { scale });
      const seq = [
        openLm,
        openLm,
        fistLm,
        fistLm,
        openLm,
        openLm,
        fistLm,
        fistLm,
        openLm,
        openLm,
      ];
      seq.forEach((lm, idx) => pushFrame(lm, idx * 130));
    } else if (motion === 'index_curl_pulse') {
      const extLm = synthesizePoseFromConditions(
        {
          ...gesture,
          landmarkConditions: {
            ...gesture.landmarkConditions,
            index: { state: 'extended', direction: 'up' },
          },
        },
        { scale },
      );
      const curlLm = transformSample(makeClosedFistForPulse(), { scale });
      const seq = [extLm, extLm, curlLm, curlLm, extLm, extLm, extLm, extLm];
      seq.forEach((lm, idx) => pushFrame(lm, idx * 120));
    } else if (motion === 'index_circle') {
      const base = synthesizePoseFromConditions(gesture, { scale });
      for (let i = 0; i < 12; i++) {
        const theta = (i / 11) * Math.PI * 1.9;
        const dx = Math.cos(theta) * 0.09;
        const dy = Math.sin(theta) * 0.09;
        const frame = base.map((pt, idx) =>
          idx === 8 ? { ...pt, x: pt.x + dx, y: pt.y + dy } : pt,
        );
        pushFrame(frame, i * 90);
      }
    } else if (motion === 'palm_flip') {
      const front = synthesizePoseFromConditions(gesture, { scale });
      const edge = front.map((pt, idx) =>
        idx === 5 || idx === 17 ? { ...pt, x: 0.5 } : pt,
      );
      const back = front.map((pt) => ({ ...pt, x: 1 - pt.x }));
      const seq = [front, front, front, edge, back, back, back, back];
      seq.forEach((lm, idx) => pushFrame(lm, idx * 75));
    }

    latencies.push(Math.max(0.5, performance.now() - t0));
    if (matched) passed += 1;
  }

  return {
    passed,
    total: totalTrials,
    latencies,
    falsePositives,
  };
}

function makeOpenHandForPulse(): LandmarkPoint[] {
  const pts = makeBaseHand();
  pts[3] = { x: 0.34, y: 0.56, z: -0.03 };
  pts[4] = { x: 0.29, y: 0.49, z: -0.04 };
  applyExtended(pts, 5, -0.02, -0.08);
  applyExtended(pts, 9, 0, -0.09);
  applyExtended(pts, 13, 0.02, -0.085);
  applyExtended(pts, 17, 0.035, -0.07);
  return pts;
}

function makeClosedFistForPulse(): LandmarkPoint[] {
  const pts = makeBaseHand();
  pts[2] = { x: 0.43, y: 0.62, z: -0.04 };
  pts[3] = { x: 0.48, y: 0.58, z: -0.06 };
  pts[4] = { x: 0.54, y: 0.56, z: -0.06 };
  applyFolded(pts, 5);
  applyFolded(pts, 9);
  applyFolded(pts, 13);
  applyFolded(pts, 17);
  return pts;
}

/**
 * Runs deterministic geometric, distance-invariance, orientation, and cross-gesture
 * conflict tests against a GestureDefinition. Used by Admin Gesture Management
 * to enforce testing before any gesture can be published as active.
 */
export function runGestureValidationSuite(
  gesture: GestureDefinition,
  allActiveGestures: GestureDefinition[],
): { passed: boolean; summary: GestureTestSummary; failureReason?: string } {
  if (gesture.recognitionMethod === 'experimental') {
    const summary: GestureTestSummary = {
      totalCases: 1,
      passedCases: 0,
      accuracy: 0,
      falsePositiveRate: 0,
      falseNegativeRate: 1,
      avgLatencyMs: 0,
      lastTestedAt: new Date().toISOString(),
      notes: 'Experimental / multi-modal gesture cannot be validated by single-hand landmark classifier yet.',
    };
    return {
      passed: false,
      summary,
      failureReason: summary.notes,
    };
  }

  if (gesture.isDynamic) {
    const dyn = runDynamicValidationSequence(gesture, allActiveGestures);
    const accuracy = dyn.passed / dyn.total;
    const avgLatency =
      dyn.latencies.reduce((a, b) => a + b, 0) / Math.max(1, dyn.latencies.length);
    const fpRate = dyn.falsePositives / Math.max(1, dyn.total * 6);
    const passed = accuracy >= 0.75 && fpRate <= 0.1;

    return {
      passed,
      summary: {
        totalCases: dyn.total,
        passedCases: dyn.passed,
        accuracy: Number(accuracy.toFixed(3)),
        falsePositiveRate: Number(fpRate.toFixed(3)),
        falseNegativeRate: Number((1 - accuracy).toFixed(3)),
        avgLatencyMs: Math.round(avgLatency * 100) / 100,
        lastTestedAt: new Date().toISOString(),
        notes: passed
          ? 'Passed multi-frame temporal trajectory validation without conflicting triggers.'
          : 'Failed temporal validation accuracy or conflict check.',
      },
      failureReason: passed
        ? undefined
        : 'Temporal validation did not reach >= 75% recognition across multi-scale trials.',
    };
  }

  // Static validation across scales, shifts, and (where orientation-invariant) mirroring
  const lateralOnly =
    gesture.landmarkConditions.index.direction === 'left' ||
    gesture.landmarkConditions.index.direction === 'right';
  const variants: Array<{ scale: number; shiftX: number; shiftY: number; mirrored: boolean }> = [
    { scale: 1.0, shiftX: 0, shiftY: 0, mirrored: false },
    { scale: 0.6, shiftX: 0.12, shiftY: -0.08, mirrored: false },
    { scale: 1.5, shiftX: -0.1, shiftY: 0.06, mirrored: false },
    { scale: 1.0, shiftX: 0.05, shiftY: 0.05, mirrored: !lateralOnly },
  ];

  const candidateUnderTest: GestureDefinition = {
    ...gesture,
    active: true,
    testingStatus: 'verified',
  };
  const testPool = allActiveGestures.some((g) => g.id === gesture.id)
    ? allActiveGestures.map((g) => (g.id === gesture.id ? candidateUnderTest : g))
    : [...allActiveGestures, candidateUnderTest];

  let passedCases = 0;
  let conflictFailures = 0;
  const latencies: number[] = [];
  let lastFailMsg = '';

  for (const v of variants) {
    const t0 = performance.now();
    const lm = synthesizePoseFromConditions(gesture, v);
    const { features, normalized } = extractFingerAnalysis(lm, 1, false);
    const selfScore = scoreGestureDefinition(
      candidateUnderTest,
      features,
      normalized,
      ZERO_TEMPORAL,
    );
    const cls = classifyLandmarks(lm, ZERO_TEMPORAL, 1, { gestures: testPool });
    latencies.push(Math.max(0.05, performance.now() - t0));

    if (
      cls.gestureId === gesture.id &&
      selfScore >= gesture.confidenceThreshold
    ) {
      passedCases += 1;
    } else if (cls.gestureId && cls.gestureId !== gesture.id) {
      conflictFailures += 1;
      lastFailMsg = `Collides with existing active gesture "${cls.gestureId}". Adjust finger or thumb rules to disambiguate.`;
    } else if (cls.ambiguousWith && cls.ambiguousWith.length > 0) {
      conflictFailures += 1;
      lastFailMsg = `Too close to existing gesture(s): ${cls.ambiguousWith.join(', ')}.`;
    } else {
      lastFailMsg = `Self-score (${Math.round(selfScore * 100)}%) fell below confidence threshold (${Math.round(gesture.confidenceThreshold * 100)}%).`;
    }
  }

  const accuracy = passedCases / variants.length;
  const avgLatency =
    latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length);
  const fpRate = conflictFailures / variants.length;
  const passed = passedCases === variants.length && conflictFailures === 0;

  return {
    passed,
    summary: {
      totalCases: variants.length,
      passedCases,
      accuracy: Number(accuracy.toFixed(3)),
      falsePositiveRate: Number(fpRate.toFixed(3)),
      falseNegativeRate: Number((1 - accuracy).toFixed(3)),
      avgLatencyMs: Math.round(avgLatency * 100) / 100,
      lastTestedAt: new Date().toISOString(),
      notes: passed
        ? 'Passed distance, position, and cross-gesture disambiguation checks.'
        : lastFailMsg || 'Validation failed.',
    },
    failureReason: passed ? undefined : lastFailMsg,
  };
}
