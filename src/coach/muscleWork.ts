import { exerciseCatalog } from '../data/exercises';

import type { MuscleGroup } from '../types/catalog';
import type { WorkoutHistoryEntry } from '../types/history';

export interface MuscleWork {
  directSets: number;
  indirectSets: number;
}

export type MuscleWorkSummary = Partial<Record<MuscleGroup, MuscleWork>>;

const INDIRECT_SET_FACTOR = 0.5;

function ensureMuscle(
  summary: MuscleWorkSummary,
  muscle: MuscleGroup
): MuscleWork {
  if (!summary[muscle]) {
    summary[muscle] = {
      directSets: 0,
      indirectSets: 0
    };
  }

  return summary[muscle]!;
}

export function getMuscleWork(
  workouts: WorkoutHistoryEntry[]
): MuscleWorkSummary {
  const summary: MuscleWorkSummary = {};

  for (const workout of workouts) {
    for (const set of workout.sets) {
      const exercise = exerciseCatalog.find(
        item => item.id === set.exerciseId
      );

      if (!exercise) continue;

      for (const muscle of exercise.primaryMuscles) {
        ensureMuscle(summary, muscle).directSets += 1;
      }

      for (const muscle of exercise.secondaryMuscles) {
        ensureMuscle(summary, muscle).indirectSets += 1;
      }
    }
  }

  return summary;
}

export function getEffectiveSets(work: MuscleWork): number {
  return work.directSets + work.indirectSets * INDIRECT_SET_FACTOR;
}

export function hasDirectWork(work?: MuscleWork): boolean {
  return (work?.directSets ?? 0) > 0;
}

export function hasIndirectWork(work?: MuscleWork): boolean {
  return (work?.indirectSets ?? 0) > 0;
}
export function getWeeklyMuscleWork(
  workouts: WorkoutHistoryEntry[],
  now = new Date()
): MuscleWorkSummary {
  const start = new Date(now);
  const day = start.getDay();
  const sinceMonday = day === 0 ? 6 : day - 1;

  start.setDate(start.getDate() - sinceMonday);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 7);

  const weeklyWorkouts = workouts.filter(workout => {
    const startedAt = new Date(workout.startedAt);

    return startedAt >= start && startedAt < end;
  });

  return getMuscleWork(weeklyWorkouts);
}


export function getRecentMuscleWork(
  workouts: WorkoutHistoryEntry[],
  days = 7,
  now = new Date()
): MuscleWorkSummary {
  const end = new Date(now);

  const start = new Date(end);
  start.setDate(start.getDate() - days);
  start.setHours(end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds());

  const recentWorkouts = workouts.filter(workout => {
    const startedAt = new Date(workout.startedAt);

    return startedAt >= start && startedAt <= end;
  });

  return getMuscleWork(recentWorkouts);
}
