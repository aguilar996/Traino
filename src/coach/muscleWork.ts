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
