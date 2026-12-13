import { describe, expect, it } from 'vitest';
import { classifyLandmarks } from '../cv/classifier';
import { runGestureValidationSuite, synthesizePoseFromConditions } from '../cv/validation';
import {
  createCustomGestureDraft,
  deleteCustomGesture,
  getActiveGestures,
  getAllGestures,
  getFavoriteGestureIds,
  getRecentlyUsedGestureIds,
  markGestureRecentlyUsed,
  recordGestureTestResult,
  resetGestureRegistryToDefaults,
  setGestureActive,
  toggleFavoriteGesture,
  updateGestureDefinition,
} from '../services/gestureRegistry';

describe('Centralized Gesture Registry & Admin Governance', () => {
  it('blocks unvalidated custom gestures from activating automatically until they pass validation', () => {
    resetGestureRegistryToDefaults();

    // A genuinely unique finger pattern not in the built-in 28:
    // Thumb folded, Index folded, Middle extended, Ring folded, Pinky extended
    const draft = createCustomGestureDraft({
      name: 'MIDDLE PINKY CUSTOM',
      shortName: 'Custom Signal',
      symbol: '✨',
      illustrationId: 'v_sign',
      meaning: 'Custom need.',
      message: 'Custom assistive message.',
      exampleSentence: 'Custom assistive message example.',
      speakable: true,
      category: 'assistance',
      recognitionMethod: 'geometric_static',
      landmarkConditions: {
        thumb: { state: 'folded', max: 0.42 },
        index: { state: 'folded', max: 0.42 },
        middle: { state: 'extended', min: 0.56 },
        ring: { state: 'folded', max: 0.42 },
        pinky: { state: 'extended', min: 0.56 },
      },
      temporalConditions: { motionType: 'none' },
      confidenceThreshold: 0.72,
      stabilityDurationMs: 400,
      cooldownMs: 1500,
      supportedOrientations: ['left_or_right'],
      howToPerform: ['Extend middle and pinky fingers.'],
      recognitionTips: ['Keep index and ring folded.'],
      beginnerInstructions: 'Extend middle and pinky only.',
      recognitionLogicSummary: 'Middle and pinky extended, others folded.',
      accentColor: 'sky',
    });

    // Must start untested and inactive
    expect(draft.testingStatus).toBe('untested');
    expect(draft.active).toBe(false);

    // Attempting to publish before testing must fail
    const blocked = setGestureActive(draft.id, true);
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('Unvalidated gestures cannot be activated');

    // Run validation suite -> should pass cleanly and allow publishing
    const validation = runGestureValidationSuite(draft, getActiveGestures());
    expect(validation.passed).toBe(true);
    expect(validation.summary.accuracy).toBe(1);
    expect(validation.summary.falsePositiveRate).toBe(0);

    recordGestureTestResult(draft.id, 'verified', validation.summary);
    const published = setGestureActive(draft.id, true);
    expect(published.ok).toBe(true);
    expect(published.gesture?.active).toBe(true);

    // Confirm the live classifier picks up the newly published custom gesture immediately
    const pose = synthesizePoseFromConditions(draft);
    expect(classifyLandmarks(pose).gestureId).toBe(draft.id);

    // Editing recognition rules must automatically deactivate & require re-testing
    const { gesture: edited, resetValidation } = updateGestureDefinition(draft.id, {
      confidenceThreshold: 0.78,
    });
    expect(resetValidation).toBe(true);
    expect(edited?.testingStatus).toBe('untested');
    expect(edited?.active).toBe(false);

    expect(deleteCustomGesture(draft.id)).toBe(true);
  });

  it('rejects conflicting custom gesture rules that collide with an existing active gesture', () => {
    resetGestureRegistryToDefaults();

    // Duplicate of shaka (thumb + pinky extended, I/M/R folded)
    const conflictingDraft = createCustomGestureDraft({
      name: 'DUPLICATE SHAKA',
      shortName: 'Dup Shaka',
      symbol: '🤙',
      illustrationId: 'shaka',
      meaning: 'Conflict test.',
      message: 'Should fail validation.',
      exampleSentence: 'Should fail validation.',
      speakable: true,
      category: 'assistance',
      recognitionMethod: 'geometric_static',
      landmarkConditions: {
        thumb: { state: 'extended', min: 0.48 },
        index: { state: 'folded', max: 0.44 },
        middle: { state: 'folded', max: 0.42 },
        ring: { state: 'folded', max: 0.44 },
        pinky: { state: 'extended', min: 0.56 },
      },
      temporalConditions: { motionType: 'none' },
      confidenceThreshold: 0.74,
      stabilityDurationMs: 420,
      cooldownMs: 1600,
      supportedOrientations: ['left_or_right'],
      howToPerform: ['Same as Shaka.'],
      recognitionTips: ['Conflict expected.'],
      beginnerInstructions: 'Conflict test.',
      recognitionLogicSummary: 'Collides with Shaka.',
      accentColor: 'amber',
    });

    const validation = runGestureValidationSuite(
      conflictingDraft,
      getActiveGestures(),
    );
    expect(validation.passed).toBe(false);
    expect(validation.failureReason).toBeDefined();
    expect(setGestureActive(conflictingDraft.id, true).ok).toBe(false);

    deleteCustomGesture(conflictingDraft.id);
  });

  it('verifies all 28 active built-in gestures pass automated validation suite without conflicts', () => {
    resetGestureRegistryToDefaults();
    const active = getActiveGestures();
    expect(active).toHaveLength(28);

    for (const g of active) {
      const res = runGestureValidationSuite(g, active);
      expect(res.passed, `Expected ${g.id} to pass validation: ${res.failureReason}`).toBe(true);
    }

    const all = getAllGestures();
    expect(all.length).toBe(32);
  });

  it('persists favorites and recently used gestures cleanly', () => {
    expect(getFavoriteGestureIds()).toEqual([]);
    toggleFavoriteGesture('l_water');
    toggleFavoriteGesture('emergency_sos');
    expect(getFavoriteGestureIds()).toEqual(['emergency_sos', 'l_water']);

    toggleFavoriteGesture('l_water');
    expect(getFavoriteGestureIds()).toEqual(['emergency_sos']);

    markGestureRecentlyUsed('thumbs_up');
    markGestureRecentlyUsed('ily_help');
    expect(getRecentlyUsedGestureIds()).toEqual(['ily_help', 'thumbs_up']);
  });
});
