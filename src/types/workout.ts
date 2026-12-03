export type ExerciseMode = 'reps' | 'timer' | 'cardio';
export type LoadType = 'external' | 'bodyweight' | 'machine' | 'none';
export type Equipment = 'dumbbells' | 'kettlebell' | 'bench' | 'bodyweight' | 'treadmill' | 'elliptical' | 'bike' | 'rower' | 'hoist' | 'plyobox' | 'medicineball' | 'stabilityball' | 'powertower';
export interface CardioPrescription { machine: 'Precor Treadmill' | 'Precor EFX Elliptical' | 'Stationary Bike' | 'Rowing Machine'; program: string; speedKph?: number; inclinePercent?: number; resistance?: number; crossRamp?: number; cadence?: string; }
export interface Exercise { id:string; loadType?:LoadType; nameEs:string; nameEn:string; mode:ExerciseMode; equipment:Equipment[]; sets:number; reps?:string; workSeconds?:number; restSeconds:number; weightSuggestion?:string; coaching:string[]; cardio?:CardioPrescription; exerciseDbQuery?:string; alternatives:string[]; }
