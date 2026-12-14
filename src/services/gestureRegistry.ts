import {
  CATEGORY_LABELS,
  GESTURES,
} from '../data/gestures';
import type {
  GestureCategory,
  GestureDefinition,
  GestureId,
  GestureTestSummary,
  TestingStatus,
} from '../types/gesture';

const REGISTRY_STORAGE_KEY = 'aigesturetalk_registry_v2';
const FAVORITES_STORAGE_KEY = 'aigesturetalk_favorites_v1';
const RECENTLY_USED_STORAGE_KEY = 'aigesturetalk_recent_gestures_v1';
const MAX_RECENT_GESTURES = 8;

export const REGISTRY_UPDATED_EVENT = 'aigesturetalk:registry-updated';

interface PersistedRegistryState {
  overrides: Record<string, Partial<GestureDefinition>>;
  customGestures: GestureDefinition[];
}

let cachedRawJson: string | null | undefined;
let cachedAllGestures: GestureDefinition[] | null = null;
let cachedActiveGestures: GestureDefinition[] | null = null;

function invalidateRegistryCache(): void {
  cachedRawJson = undefined;
  cachedAllGestures = null;
  cachedActiveGestures = null;
}

function emitRegistryUpdated(): void {
  invalidateRegistryCache();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REGISTRY_UPDATED_EVENT));
  }
}

function readPersistedState(): PersistedRegistryState {
  if (typeof window === 'undefined') {
    return { overrides: {}, customGestures: [] };
  }
  try {
    const raw = window.localStorage.getItem(REGISTRY_STORAGE_KEY);
    if (!raw) return { overrides: {}, customGestures: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedRegistryState>;
    return {
      overrides:
        parsed.overrides && typeof parsed.overrides === 'object'
          ? parsed.overrides
          : {},
      customGestures: Array.isArray(parsed.customGestures)
        ? parsed.customGestures
        : [],
    };
  } catch {
    return { overrides: {}, customGestures: [] };
  }
}

function writePersistedState(state: PersistedRegistryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
  emitRegistryUpdated();
}

export function getAllGestures(): GestureDefinition[] {
  const raw =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return window.localStorage.getItem(REGISTRY_STORAGE_KEY);
          } catch {
            return null;
          }
        })()
      : null;

  if (cachedAllGestures && cachedRawJson === raw) {
    return cachedAllGestures;
  }

  const persisted = readPersistedState();
  const baseMerged = GESTURES.map((g) => {
    const patch = persisted.overrides[g.id];
    if (!patch) return g;
    const merged: GestureDefinition = {
      ...g,
      ...patch,
      id: g.id,
    };
    merged.categoryLabel = CATEGORY_LABELS[merged.category] ?? merged.categoryLabel;
    // Enforce safety invariant: unverified gestures cannot stay active
    if (merged.testingStatus !== 'verified') {
      merged.active = false;
    }
    return merged;
  });

  const customSanitized = persisted.customGestures.map((g) => {
    const merged: GestureDefinition = {
      ...g,
      categoryLabel: CATEGORY_LABELS[g.category] ?? g.categoryLabel,
    };
    if (merged.testingStatus !== 'verified') {
      merged.active = false;
    }
    return merged;
  });

  cachedRawJson = raw;
  cachedAllGestures = [...baseMerged, ...customSanitized];
  cachedActiveGestures = cachedAllGestures.filter(
    (g) => g.active && g.testingStatus === 'verified',
  );
  return cachedAllGestures;
}

export function getActiveGestures(): GestureDefinition[] {
  getAllGestures();
  return cachedActiveGestures ?? [];
}

export function getGestureById(id: GestureId): GestureDefinition | undefined {
  return getAllGestures().find((g) => g.id === id);
}

export function createCustomGestureDraft(
  draft: Omit<
    GestureDefinition,
    | 'id'
    | 'categoryLabel'
    | 'testingStatus'
    | 'active'
    | 'isDynamic'
    | 'testSummary'
  > & { id?: string; isDynamic?: boolean },
): GestureDefinition {
  const persisted = readPersistedState();
  const slugBase =
    draft.id?.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') ||
    draft.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') ||
    'custom_gesture';

  const existingIds = new Set(getAllGestures().map((g) => g.id));
  let finalId = slugBase;
  let suffix = 2;
  while (existingIds.has(finalId)) {
    finalId = `${slugBase}_${suffix}`;
    suffix += 1;
  }

  const newGesture: GestureDefinition = {
    ...draft,
    id: finalId,
    categoryLabel: CATEGORY_LABELS[draft.category],
    isDynamic:
      draft.isDynamic ??
      (draft.recognitionMethod !== 'geometric_static' &&
        draft.recognitionMethod !== 'experimental'),
    // Critical safety rule: new gestures never activate automatically before testing
    testingStatus: 'untested',
    active: false,
  };

  persisted.customGestures.push(newGesture);
  writePersistedState(persisted);
  return newGesture;
}

export function updateGestureDefinition(
  id: GestureId,
  patch: Partial<GestureDefinition>,
): { gesture: GestureDefinition | null; resetValidation: boolean } {
  const persisted = readPersistedState();
  const existing = getGestureById(id);
  if (!existing) {
    return { gesture: null, resetValidation: false };
  }

  // If recognition configuration changed, require re-testing before publishing
  const recognitionConfigChanged =
    patch.landmarkConditions !== undefined ||
    patch.temporalConditions !== undefined ||
    patch.recognitionMethod !== undefined ||
    patch.confidenceThreshold !== undefined;

  const safePatch: Partial<GestureDefinition> = { ...patch };
  if (patch.category) {
    safePatch.categoryLabel = CATEGORY_LABELS[patch.category as GestureCategory];
  }

  let resetValidation = false;
  if (recognitionConfigChanged) {
    safePatch.testingStatus = 'untested';
    safePatch.active = false;
    resetValidation = true;
  }

  const nextTestingStatus =
    safePatch.testingStatus ?? existing.testingStatus;
  if (safePatch.active === true && nextTestingStatus !== 'verified') {
    safePatch.active = false;
  }

  const isBuiltin = GESTURES.some((g) => g.id === id);
  if (isBuiltin) {
    persisted.overrides[id] = {
      ...(persisted.overrides[id] ?? {}),
      ...safePatch,
    };
  } else {
    persisted.customGestures = persisted.customGestures.map((g) =>
      g.id === id ? { ...g, ...safePatch } : g,
    );
  }

  writePersistedState(persisted);
  return {
    gesture: getGestureById(id) ?? null,
    resetValidation,
  };
}

export function setGestureActive(
  id: GestureId,
  active: boolean,
): { ok: boolean; error?: string; gesture?: GestureDefinition } {
  const gesture = getGestureById(id);
  if (!gesture) {
    return { ok: false, error: 'Gesture not found.' };
  }
  if (active && gesture.testingStatus !== 'verified') {
    return {
      ok: false,
      error:
        'Unvalidated gestures cannot be activated automatically. Run and pass validation tests first.',
    };
  }
  const { gesture: updated } = updateGestureDefinition(id, { active });
  return { ok: true, gesture: updated ?? gesture };
}

export function recordGestureTestResult(
  id: GestureId,
  status: TestingStatus,
  summary: GestureTestSummary,
): GestureDefinition | null {
  const persisted = readPersistedState();
  const existing = getGestureById(id);
  if (!existing) return null;

  const patch: Partial<GestureDefinition> = {
    testingStatus: status,
    testSummary: summary,
    active: status === 'verified' ? existing.active : false,
  };

  const isBuiltin = GESTURES.some((g) => g.id === id);
  if (isBuiltin) {
    persisted.overrides[id] = {
      ...(persisted.overrides[id] ?? {}),
      ...patch,
    };
  } else {
    persisted.customGestures = persisted.customGestures.map((g) =>
      g.id === id ? { ...g, ...patch } : g,
    );
  }

  writePersistedState(persisted);
  return getGestureById(id) ?? null;
}

export function deleteCustomGesture(id: GestureId): boolean {
  if (GESTURES.some((g) => g.id === id)) {
    return false;
  }
  const persisted = readPersistedState();
  const before = persisted.customGestures.length;
  persisted.customGestures = persisted.customGestures.filter((g) => g.id !== id);
  if (persisted.customGestures.length === before) return false;
  writePersistedState(persisted);
  return true;
}

export function resetGestureRegistryToDefaults(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(REGISTRY_STORAGE_KEY);
  }
  emitRegistryUpdated();
}

// =========================================================================
// FAVORITES & RECENTLY USED GESTURES
// =========================================================================

export function getFavoriteGestureIds(): GestureId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GestureId[]) : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteGesture(id: GestureId): GestureId[] {
  const current = getFavoriteGestureIds();
  const next = current.includes(id)
    ? current.filter((item) => item !== id)
    : [id, ...current];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  emitRegistryUpdated();
  return next;
}

export function getRecentlyUsedGestureIds(): GestureId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_USED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GestureId[]) : [];
  } catch {
    return [];
  }
}

export function markGestureRecentlyUsed(id: GestureId): GestureId[] {
  const current = getRecentlyUsedGestureIds();
  const next = [id, ...current.filter((item) => item !== id)].slice(
    0,
    MAX_RECENT_GESTURES,
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        RECENTLY_USED_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage errors
    }
  }
  emitRegistryUpdated();
  return next;
}
