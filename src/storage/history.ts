import type { SetResult, WorkoutHistoryEntry } from '../types/history';

const KEY = 'traino-history-v1';

function readAll(): WorkoutHistoryEntry[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as WorkoutHistoryEntry[]; }
  catch { return []; }
}

function writeAll(entries: WorkoutHistoryEntry[]) {
  localStorage.setItem(KEY, JSON.stringify(entries));
}

export function startWorkout(workoutName: string): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const entries = readAll();
  entries.unshift({ id, startedAt: new Date().toISOString(), workoutName, sets: [] });
  writeAll(entries.slice(0,100));
  return id;
}

export function recordSet(workoutId: string, result: SetResult) {
  const entries = readAll();
  const workout = entries.find(item => item.id === workoutId);
  if (!workout) return;
  const existing = workout.sets.findIndex(s => s.exerciseId === result.exerciseId && s.setNumber === result.setNumber);
  if (existing >= 0) workout.sets[existing] = result;
  else workout.sets.push(result);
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

export function getLastSets(exerciseId: string, limit = 3): SetResult[] {
  return readAll().flatMap(w => w.sets).filter(s => s.exerciseId === exerciseId).sort((a,b) => b.completedAt.localeCompare(a.completedAt)).slice(0,limit);
}

export function getWorkout(workoutId: string): WorkoutHistoryEntry | undefined {
  return readAll().find(item => item.id === workoutId);
}

export function getCompletedThisWeek(now = new Date()): number {   const startOfWeek = new Date(now);    const currentDay = startOfWeek.getDay();   const daysSinceMonday = currentDay === 0 ? 6 : currentDay - 1;    startOfWeek.setDate(startOfWeek.getDate() - daysSinceMonday);   startOfWeek.setHours(0, 0, 0, 0);    const endOfWeek = new Date(startOfWeek);   endOfWeek.setDate(endOfWeek.getDate() + 7);    return readAll().filter(workout => {     if (!workout.completedAt) {       return false;     }      const completed = new Date(workout.completedAt);      return completed >= startOfWeek && completed < endOfWeek;   }).length; }
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(now.getDate() + diffToMonday);

  return readAll().filter(item =>
    item.completedAt && new Date(item.completedAt) >= start
  ).length;
}
