export type Availability = 'confirmed' | 'pending' | 'disabled';
const KEY = 'traino-exercise-availability-v1';
export function getExerciseOverrides(): Record<string, Availability> {
  try { const value = JSON.parse(localStorage.getItem(KEY) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
  catch { return {}; }
}
export function getExerciseAvailability(id: string): Availability {
  return getExerciseOverrides()[id] ?? 'confirmed';
}
export function setExerciseAvailability(id: string, status: Availability): void {
  const overrides = getExerciseOverrides(); overrides[id] = status;
  localStorage.setItem(KEY, JSON.stringify(overrides));
}
export function isExerciseAllowed(id: string): boolean {
  return getExerciseAvailability(id) !== 'disabled';
}
