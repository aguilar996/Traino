import type { SetResult, WorkoutHistoryEntry } from '../types/history';

const KEY = 'traino-history-v1';

function readAll(): WorkoutHistoryEntry[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as WorkoutHistoryEntry[]; }
  catch { return []; }
}
function writeAll(entries: WorkoutHistoryEntry[]) { localStorage.setItem(KEY, JSON.stringify(entries)); }

export function startWorkout(workoutName: string): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const entries = readAll();
  entries.unshift({ id, startedAt: new Date().toISOString(), workoutName, sets: [] });
  writeAll(entries.slice(0, 100));
  return id;
}
export function recordSet(workoutId: string, result: SetResult) {
  const entries = readAll();
  const workout = entries.find(item => item.id === workoutId);
  if (!workout) return;
  const existing = workout.sets.findIndex(set => set.exerciseId === result.exerciseId && set.setNumber === result.setNumber);
  if (existing >= 0) workout.sets[existing] = result; else workout.sets.push(result);
  writeAll(entries);
}
export function completeWorkout(workoutId: string) {
  const entries = readAll();
  const workout = entries.find(item => item.id === workoutId);
  if (!workout) return;
  workout.completedAt = new Date().toISOString();
  writeAll(entries);
}
export function getHistory(): WorkoutHistoryEntry[] { return readAll(); }
export function getWorkout(workoutId: string) { return readAll().find(item => item.id === workoutId); }
export function getLastSets(exerciseId: string, limit = 3): SetResult[] {
  const workouts = readAll().filter(workout => workout.completedAt);
  const latestWorkout = workouts.find(workout => workout.sets.some(set => set.exerciseId === exerciseId));
  if (!latestWorkout) return [];
  return latestWorkout.sets.filter(set => set.exerciseId === exerciseId).sort((a,b) => a.setNumber-b.setNumber).slice(0,limit);
}
export function getCompletedThisWeek(now = new Date()): number {
  const start = new Date(now); const day = start.getDay(); const sinceMonday = day === 0 ? 6 : day - 1;
  start.setDate(start.getDate() - sinceMonday); start.setHours(0,0,0,0);
  const end = new Date(start); end.setDate(end.getDate()+7);
  return readAll().filter(workout => workout.completedAt && new Date(workout.completedAt) >= start && new Date(workout.completedAt) < end).length;
}
