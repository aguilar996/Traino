import type { Equipment, ExerciseMode } from './workout';

export type MovementPattern =
  | 'squat' | 'hinge' | 'lunge' | 'horizontal-push' | 'vertical-push'
  | 'horizontal-pull' | 'vertical-pull' | 'elbow-flexion' | 'elbow-extension'
  | 'knee-extension' | 'knee-flexion' | 'carry' | 'core-anti-extension'
  | 'core-flexion' | 'core-rotation' | 'cardio';

export type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quadriceps'
  | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'forearms' | 'cardio';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface CatalogExercise {
  id: string;
  nameEs: string;
  nameEn: string;
  movement: MovementPattern;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment[];
  difficulty: Difficulty;
  mode: ExerciseMode;
  defaultSets: number;
  repRange?: [number, number];
  workSeconds?: number;
  restSeconds: number;
  weightSuggestion?: string;
  visualFile?: string;
  coaching: string[];
  compound: boolean;
  unilateral: boolean;
  fatLossScore: 1|2|3|4|5;
  hypertrophyScore: 1|2|3|4|5;
  fatigueScore: 1|2|3|4|5;
}
