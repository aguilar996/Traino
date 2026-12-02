export type ExerciseMode = 'reps' | 'timer' | 'cardio';
export type Equipment = 'dumbbells' | 'bench' | 'bodyweight' | 'treadmill' | 'elliptical' | 'hoist';

export interface CardioPrescription {
  machine: 'Precor Treadmill' | 'Precor EFX Elliptical';
  program: string;
  speedKph?: number;
  inclinePercent?: number;
  resistance?: number;
  crossRamp?: number;
  cadence?: string;
}

export interface Exercise {
  id: string;
  nameEs: string;
  nameEn: string;
  mode: ExerciseMode;
  equipment: Equipment[];
  sets: number;
  reps?: string;
  workSeconds?: number;
  restSeconds: number;
  weightSuggestion?: string;
  coaching: string[];
  cardio?: CardioPrescription;
  visualUrl?: string;
  alternatives: string[];
}
