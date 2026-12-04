import { exerciseCatalog } from '../data/exercises';
import type { MuscleGroup } from '../types/catalog';
import type { WorkoutHistoryEntry } from '../types/history';
import type { RecoveryEntry } from '../types/recovery';

export interface MuscleVolume { muscle: MuscleGroup; sets14Days: number; averagePerWeek: number; }
export interface VolumeReport {
  windowStart: string;
  windowEnd: string;
  completedWorkouts: number;
  muscles: MuscleVolume[];
  recommendation: string;
  status: 'insufficient-data' | 'review' | 'maintain';
}

const MUSCLES: MuscleGroup[] = ['chest','back','shoulders','quadriceps','hamstrings','glutes','core','biceps','triceps','calves'];
export function analyzeVolume(history: WorkoutHistoryEntry[], recovery: RecoveryEntry[], now = new Date()): VolumeReport {
  const start = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const catalog = new Map(exerciseCatalog.map(e => [e.id, e]));
  const workouts = history.filter(w => w.completedAt && new Date(w.completedAt) >= start && new Date(w.completedAt) <= now);
  const totals = new Map<MuscleGroup, number>(MUSCLES.map(m => [m,0]));
  for (const workout of workouts) {
    for (const set of workout.sets) {
      const exercise = catalog.get(set.exerciseId);
      if (!exercise || exercise.mode === 'cardio') continue;
      // Count each confirmed set once for each primary muscle, not secondary muscles.
      for (const muscle of exercise.primaryMuscles) totals.set(muscle, (totals.get(muscle) ?? 0) + 1);
    }
  }
  const muscles = MUSCLES.map(muscle => ({ muscle, sets14Days: totals.get(muscle) ?? 0, averagePerWeek: (totals.get(muscle) ?? 0)/2 }));
  const recentRecovery = recovery.filter(r => new Date(`${r.date}T12:00:00`) >= start);
  const fatigued = recentRecovery.some(r => r.recovery === 'very-fatigued' || r.effort === 'very-hard');
  let status: VolumeReport['status'] = 'maintain';
  let recommendation = 'Mantén el volumen actual mientras sigas progresando.';
  if (workouts.length < 4) { status = 'insufficient-data'; recommendation = 'Necesitamos al menos 4 sesiones completas en 14 días para revisar el volumen.'; }
  else if (fatigued) { status = 'review'; recommendation = 'Reportaste fatiga elevada. No aumentes series; revisa recuperación y rendimiento.'; }
  else { recommendation = 'Volumen registrado. No se aplicarán aumentos automáticos: revisa progreso y recuperación antes de cambiar series.'; }
  return { windowStart: start.toISOString(), windowEnd: now.toISOString(), completedWorkouts: workouts.length, muscles, recommendation, status };
}
