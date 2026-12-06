import { getSessionMode, getStorageKey } from './sessionMode';

export type Availability =
  | 'confirmed'
  | 'pending'
  | 'disabled';

const KEY = 'traino-exercise-availability-v1';  const globallyDisabledExercises = new Set<string>([   'hoist-row' ]);

function availabilityKey(): string | null {
  if (!getSessionMode()) return null;

  return getStorageKey(KEY);
}

export function getExerciseOverrides(): Record<string, Availability> {
  const key = availabilityKey();

  if (!key) return {};

  try {
    const value = JSON.parse(
      localStorage.getItem(key) ?? '{}'
    );

    return value &&
      typeof value === 'object' &&
      !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}

export function getExerciseAvailability(
  id: string
): Availability {
  return getExerciseOverrides()[id] ?? 'confirmed';
}

export function setExerciseAvailability(
  id: string,
  status: Availability
): void {
  const key = availabilityKey();

  if (!key) return;

  const overrides = getExerciseOverrides();

  overrides[id] = status;

  localStorage.setItem(
    key,
    JSON.stringify(overrides)
  );
}

export function isExerciseAllowed(
  id: string
): boolean {
  if (globallyDisabledExercises.has(id)) return false;

  return getExerciseAvailability(id) !== 'disabled';
}
