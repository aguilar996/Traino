import { exerciseCatalog } from '../data/exercises';
import type { CatalogExercise, MovementPattern, MuscleGroup } from '../types/catalog';
import type { Exercise } from '../types/workout';
import type { PlanId, WorkoutDuration } from '../data/workoutPlans';
import type { WorkoutHistoryEntry } from '../types/history';
import { equipmentTransitionCost } from './equipmentOptimizer';
import { isExerciseAllowed } from '../storage/exerciseAvailability';
import { getRecoveryEntries } from '../storage/recovery';
import { getAdaptivePlanDecision } from '../storage/adaptivePlan';
import { getRecoveryAdvice } from './recoveryEngine';
import { getHistory } from '../storage/history';
import { getRecentMuscleWork, getEffectiveSets } from './muscleWork';

const requirements: Record<Exclude<PlanId, 'OPTIONAL'>, MovementPattern[]> = {
  A: ['squat', 'horizontal-push', 'horizontal-pull', 'hinge', 'core-anti-extension'],
  B: ['lunge', 'vertical-pull', 'vertical-push', 'horizontal-pull', 'core-anti-extension'],
  C: ['step', 'horizontal-push', 'horizontal-pull', 'hinge', 'core-flexion']
};
const emphasis: Record<Exclude<PlanId, 'OPTIONAL'>, string[]> = {
  A: ['dumbbells', 'bench'], B: ['hoist', 'dumbbells'], C: ['hoist', 'plyobox']
};
const strengthHistory = (history: WorkoutHistoryEntry[]) => history
  .filter(w => Boolean(w.completedAt) && /Full Body [ABC]\b/i.test(w.workoutName))
  .sort((a, b) => Date.parse(b.completedAt ?? b.startedAt) - Date.parse(a.completedAt ?? a.startedAt));

function recentExposure(id: string, history: WorkoutHistoryEntry[]) {
  const recent = strengthHistory(history).slice(0, 6);
  const lastIndex = recent.findIndex(w => w.sets.some(s => s.exerciseId === id));
  const count = recent.filter(w => w.sets.some(s => s.exerciseId === id)).length;
  return { count, lastIndex };
}

function score(x: CatalogExercise, selected: CatalogExercise[], plan: Exclude<PlanId, 'OPTIONAL'>,
  recentWork: ReturnType<typeof getRecentMuscleWork>, history: WorkoutHistoryEntry[], lowRecovery: boolean): number {
  let n = x.hypertrophyScore * 5 + x.fatLossScore * 3 - x.fatigueScore * (lowRecovery ? 5 : 2);
  if (x.equipment.some(eq => emphasis[plan].includes(eq))) n += 10;
  n -= equipmentTransitionCost(x, selected) * 5;
  if (selected.some(s => s.primaryMuscles.some(m => x.primaryMuscles.includes(m)))) n -= 8;
  for (const muscle of x.primaryMuscles) {
    if (muscle === 'cardio') continue;
    const work = recentWork[muscle];
    if (!work || work.directSets === 0) n += 12;
    else {
      const effective = getEffectiveSets(work);
      n += effective < 4 ? 8 : effective < 8 ? 3 : effective >= 12 ? -8 : 0;
    }
  }
  const exposure = recentExposure(x.id, history);
  if (exposure.lastIndex === 0) n -= 9;
  n -= Math.max(0, exposure.count - 2) * 5;
  // Small continuity bonus preserves measurable progress without locking exercises forever.
  if (exposure.count === 1 || exposure.count === 2) n += 3;
  return n;
}
function pick(pattern: MovementPattern, selected: CatalogExercise[], plan: Exclude<PlanId, 'OPTIONAL'>,
  recentWork: ReturnType<typeof getRecentMuscleWork>, history: WorkoutHistoryEntry[], lowRecovery: boolean) {
  return exerciseCatalog.filter(x => x.movement === pattern && isExerciseAllowed(x.id) && !selected.some(s => s.id === x.id))
    .sort((a, b) => score(b, selected, plan, recentWork, history, lowRecovery) - score(a, selected, plan, recentWork, history, lowRecovery)
      || a.id.localeCompare(b.id))[0];
}
function pickDirectAccessory(recentWork: ReturnType<typeof getRecentMuscleWork>, selected: CatalogExercise[],
  lowRecovery = false): CatalogExercise | undefined {
  const muscles: MuscleGroup[] = ['shoulders', 'biceps', 'triceps', 'calves', 'hamstrings', 'quadriceps', 'chest', 'back', 'core'];
  return exerciseCatalog.filter(x => !x.compound && x.mode === 'reps' && isExerciseAllowed(x.id)
    && !selected.some(s => s.id === x.id) && x.primaryMuscles.some(m => muscles.includes(m)))
    .map(exercise => {
      let priority = 0;
      for (const muscle of exercise.primaryMuscles) {
        if (!muscles.includes(muscle)) continue;
        const work = recentWork[muscle];
        if (!work || work.directSets === 0) priority += 20 - (work?.indirectSets ?? 0) * 0.5;
        else priority += getEffectiveSets(work) < 4 ? 12 : getEffectiveSets(work) < 8 ? 4 : -10;
      }
      priority += exercise.hypertrophyScore * 2 - exercise.fatigueScore * (lowRecovery ? 5 : 2);
      priority -= equipmentTransitionCost(exercise, selected) * 3;
      return { exercise, priority };
    }).filter(x => x.priority > 0)
    .sort((a, b) => b.priority - a.priority || a.exercise.id.localeCompare(b.exercise.id))[0]?.exercise;
}
export function getDirectAccessoryDiagnostic() {
  const recentWork = getRecentMuscleWork(getHistory(), 7);
  const exercise = pickDirectAccessory(recentWork, []);
  if (!exercise) return null;
  return { exercise, muscles: exercise.primaryMuscles.map(muscle => ({
    muscle, directSets: recentWork[muscle]?.directSets ?? 0,
    indirectSets: recentWork[muscle]?.indirectSets ?? 0,
    effectiveSets: recentWork[muscle] ? getEffectiveSets(recentWork[muscle]!) : 0
  })) };
}
export function toWorkoutExercise(x: CatalogExercise, sets: number): Exercise {
  return { id: x.id, loadType: x.loadType, nameEs: x.nameEs, nameEn: x.nameEn, mode: x.mode,
    equipment: x.equipment, sets, reps: x.repRange ? `${x.repRange[0]}–${x.repRange[1]}` : undefined,
    workSeconds: x.workSeconds, restSeconds: x.restSeconds, weightSuggestion: x.weightSuggestion,
    coaching: x.coaching, exerciseDbQuery: x.visualFile, alternatives: [] };
}
export function generateStrengthBlock(plan: Exclude<PlanId, 'OPTIONAL'>, duration: WorkoutDuration): Exercise[] {
  const history = getHistory();
  const recentWork = getRecentMuscleWork(history, 7);
  const advice = getRecoveryAdvice(getRecoveryEntries());
  const decision = getAdaptivePlanDecision();
  const lowRecovery = advice.score < 0;
  const selected: CatalogExercise[] = [];
  for (const pattern of requirements[plan]) {
    const exercise = pick(pattern, selected, plan, recentWork, history, lowRecovery);
    if (exercise) selected.push(exercise);
  }
  const normalSets = duration === 45 ? 3 : 2;
  const finalSets = decision?.decision === 'accepted' ? Math.max(1, Math.round(normalSets * advice.volumeFactor)) : normalSets;
  const exercises = selected.map(x => toWorkoutExercise(x, finalSets));
  if (duration === 45 && !lowRecovery) {
    const accessory = pickDirectAccessory(recentWork, selected);
    if (accessory) exercises.push(toWorkoutExercise(accessory, 2));
  }
  return exercises;
}
export function getCoachPlanExplanation(plan: Exclude<PlanId, 'OPTIONAL'>): string[] {
  const work = getRecentMuscleWork(getHistory(), 7);
  const advice = getRecoveryAdvice(getRecoveryEntries());
  const muscles: MuscleGroup[] = ['chest', 'back', 'shoulders', 'quadriceps', 'hamstrings', 'glutes', 'core', 'biceps', 'triceps', 'calves'];
  const gaps = muscles.filter(m => (work[m]?.directSets ?? 0) === 0);
  return [
    `Plan ${plan}: patrones complementarios de fuerza para una cobertura corporal equilibrada.`,
    gaps.length ? `Sin trabajo directo registrado en 7 días: ${gaps.slice(0, 4).join(', ')}.` : 'Hay trabajo directo registrado en los principales grupos musculares.',
    advice.message,
    'La selección equilibra continuidad para progresar y variedad entre sesiones.'
  ];
}
