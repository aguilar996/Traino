export interface SetResult {
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  reps?: number;
  weightText?: string;
  weightValue?: number;
  weightUnit?: 'lb' | 'kg';
  completedAt: string;
}

export interface WorkoutHistoryEntry {
  id: string;
  startedAt: string;
  completedAt?: string;
  workoutName: string;
  sets: SetResult[];
}
