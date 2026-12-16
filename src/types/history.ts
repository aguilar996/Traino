export interface SetResult {
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  reps?: number;
  weightText?: string;
  weightValue?: number;
  weightUnit?: 'lb' | 'kg';
  completedAt: string;
  cardio?: {
  durationSeconds: number;
  speedKph?: number;
  inclinePercent?: number;
  crossRamp?: number;
  resistance?: number;
};
}

export interface WorkoutHistoryEntry {
  id: string;
  startedAt: string;
  completedAt?: string;
  workoutName: string;
  sets: SetResult[];
}
