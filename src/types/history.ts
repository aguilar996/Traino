export interface SetResult {
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  reps?: number;
  weightText?: string;
  completedAt: string;
}

export interface WorkoutHistoryEntry {
  id: string;
  startedAt: string;
  completedAt?: string;
  workoutName: string;
  sets: SetResult[];
}
