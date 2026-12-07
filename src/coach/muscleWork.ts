import { exerciseCatalog } from '../data/exercises';
import type { MuscleGroup } from '../types/catalog';
import type { WorkoutHistoryEntry } from '../types/history';

export interface MuscleWork { directSets: number; indirectSets: number; }
export type MuscleWorkSummary = Partial<Record<MuscleGroup, MuscleWork>>;
const INDIRECT_SET_FACTOR = 0.5;
const catalog = new Map(exerciseCatalog.map(exercise => [exercise.id, exercise]));

function ensureMuscle(summary: MuscleWorkSummary, muscle: MuscleGroup): MuscleWork {
  if (!summary[muscle]) summary[muscle] = { directSets: 0, indirectSets: 0 };
  return summary[muscle]!;
}

export function getMuscleWork(workouts: WorkoutHistoryEntry[]): MuscleWorkSummary {
  const summary: MuscleWorkSummary = {};
  for (const workout of workouts) {
    const uniqueSets = new Set<string>();
    for (const set of workout.sets) {
      const key = JSON.stringify([set.exerciseId, set.setNumber]);
      if (uniqueSets.has(key)) continue;
      uniqueSets.add(key);
      const exercise = catalog.get(set.exerciseId);
      if (!exercise || exercise.mode === 'cardio') continue;
      for (const muscle of exercise.primaryMuscles) ensureMuscle(summary, muscle).directSets += 1;
      for (const muscle of exercise.secondaryMuscles) {
        if (!exercise.primaryMuscles.includes(muscle)) ensureMuscle(summary, muscle).indirectSets += 1;
      }
    }
  }
  return summary;
}
export function getEffectiveSets(work: MuscleWork): number { return work.directSets + work.indirectSets * INDIRECT_SET_FACTOR; }
export function hasDirectWork(work?: MuscleWork): boolean { return (work?.directSets ?? 0) > 0; }
export function hasIndirectWork(work?: MuscleWork): boolean { return (work?.indirectSets ?? 0) > 0; }
export function getWeeklyMuscleWork(workouts: WorkoutHistoryEntry[], now = new Date()): MuscleWorkSummary {
  const start = new Date(now);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 7);
  return getMuscleWork(workouts.filter(workout => {
    const date = new Date(workout.completedAt ?? workout.startedAt);
    return date >= start && date < end;
  }));
}
export function getRecentMuscleWork(workouts: WorkoutHistoryEntry[], days = 7, now = new Date()): MuscleWorkSummary {
  const start = new Date(now.getTime() - days * 86400000);
  return getMuscleWork(workouts.filter(workout => {
    const date = new Date(workout.completedAt ?? workout.startedAt);
    return date >= start && date <= now;
  }));
}
