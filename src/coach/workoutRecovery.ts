import type { Exercise } from '../types/workout';
import { getStorageKey } from '../storage/sessionMode';

const KEY = 'traino-active-workout-v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
export interface CardioDraft {
  speedKph?: number;
  inclinePercent?: number;
  crossRamp?: number;
  resistance?: number;
}
export interface WorkoutCheckpoint {
  schema: 1;
  savedAt: number;
  workoutId: string | null;
  workoutName: string;
  targetDuration: 30 | 45;
  exercises: Exercise[];
  index: number;
  setNo: number;
  completed: Record<number, number[]>;
  skipped: number[];
  drafts: Record<string, { weightValue: number; weightUnit: 'lb' | 'kg'; reps: number; boxHeightIn: number }>;
  cardioDrafts?: Record<string, CardioDraft>;
  cardioBlockSeconds?: number;
  liveEffort: 'strong' | 'normal' | 'tired' | 'exhausted';
  phase: 'ready' | 'work' | 'rest' | 'confirm';
  seconds: number;
  deadline: number | null;
  paused: boolean;
  startedAt: number | null;
}
function key(): string { return getStorageKey(KEY); }
export function saveWorkoutCheckpoint(checkpoint: Omit<WorkoutCheckpoint, 'schema' | 'savedAt'>): void {
  try { localStorage.setItem(key(), JSON.stringify({ ...checkpoint, schema: 1, savedAt: Date.now() })); }
  catch { /* never interrupt a workout */ }
}
export function readWorkoutCheckpoint(): WorkoutCheckpoint | null {
  try {
    const raw = localStorage.getItem(key());
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const c = value as Partial<WorkoutCheckpoint>;
    if (c.schema !== 1 || !Number.isFinite(c.savedAt) || Date.now() - c.savedAt! > MAX_AGE_MS || c.savedAt! > Date.now() + 60_000) return null;
    if (!Array.isArray(c.exercises) || c.exercises.length === 0 || !c.exercises.every(e => e && typeof e.id === 'string' && Number.isInteger(e.sets) && e.sets > 0)) return null;
    if (typeof c.workoutName !== 'string' || (c.targetDuration !== 30 && c.targetDuration !== 45)) return null;
    if (!Number.isInteger(c.index) || c.index! < 0 || c.index! >= c.exercises.length) return null;
    if (!Number.isInteger(c.setNo) || c.setNo! < 1 || c.setNo! > c.exercises[c.index!].sets) return null;
    if (!c.completed || typeof c.completed !== 'object' || !Array.isArray(c.skipped) || !c.drafts || typeof c.drafts !== 'object') return null;
    if (!['ready', 'work', 'rest', 'confirm'].includes(c.phase ?? '')) return null;
    if (!Number.isFinite(c.seconds) || c.seconds! < 0 || !['strong','normal','tired','exhausted'].includes(c.liveEffort ?? '')) return null;
    if (c.cardioDrafts !== undefined && (!c.cardioDrafts || typeof c.cardioDrafts !== 'object' || Array.isArray(c.cardioDrafts))) return null;
    if (c.cardioBlockSeconds !== undefined && (!Number.isFinite(c.cardioBlockSeconds) || c.cardioBlockSeconds < 0)) return null;
    return c as WorkoutCheckpoint;
  } catch { return null; }
}
export function clearWorkoutCheckpoint(): void { localStorage.removeItem(key()); }
