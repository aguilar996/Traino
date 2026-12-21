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
import { getMuscleWork, getEffectiveSets, type MuscleWorkSummary } from './muscleWork';

type MainPlan = Exclude<PlanId, 'OPTIONAL'>;
type Role = 'lower' | 'push' | 'pull' | 'structural';

const trackedMuscles: MuscleGroup[] = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quadriceps', 'hamstrings', 'glutes', 'calves', 'core'
];

// A/B/C are light tie-breakers only. Recent muscle coverage has more influence.
const labelBias: Record<MainPlan, { movements: MovementPattern[]; equipment: string[] }> = {
  A: { movements: ['squat', 'horizontal-push'], equipment: ['dumbbells', 'bench'] },
  B: { movements: ['lunge', 'vertical-pull', 'vertical-push'], equipment: ['hoist', 'dumbbells'] },
  C: { movements: ['hinge', 'step', 'horizontal-push'], equipment: ['hoist', 'plyobox'] }
};

const lowerPatterns = new Set<MovementPattern>(['squat', 'hinge', 'lunge', 'step', 'knee-extension', 'knee-flexion']);
const pushPatterns = new Set<MovementPattern>(['horizontal-push', 'vertical-push']);
const pullPatterns = new Set<MovementPattern>(['horizontal-pull', 'vertical-pull']);

const strengthHistory = (history: WorkoutHistoryEntry[]) => history
  .filter(workout => Boolean(workout.completedAt) && /Full Body [ABC]\b/i.test(workout.workoutName))
  .sort((a, b) => Date.parse(b.completedAt ?? b.startedAt) - Date.parse(a.completedAt ?? a.startedAt));

function recentExposure(id: string, history: WorkoutHistoryEntry[]) {
  const recent = strengthHistory(history).slice(0, 6);
  return {
    count: recent.filter(workout => workout.sets.some(set => set.exerciseId === id)).length,
    lastIndex: recent.findIndex(workout => workout.sets.some(set => set.exerciseId === id))
  };
}

// Two calendar weeks, with current-week sets weighted more heavily.
// Only completed sessions count. This works even if A/B/C crosses a week boundary.
function coverageHistory(history: WorkoutHistoryEntry[], now = new Date()): MuscleWorkSummary {
  const startCurrent = new Date(now);
  startCurrent.setDate(startCurrent.getDate() - ((startCurrent.getDay() + 6) % 7));
  startCurrent.setHours(0, 0, 0, 0);
  const startPrevious = new Date(startCurrent);
  startPrevious.setDate(startPrevious.getDate() - 7);
  const completed = history.filter(item => Boolean(item.completedAt));
  const current = getMuscleWork(completed.filter(item => new Date(item.completedAt!) >= startCurrent && new Date(item.completedAt!) <= now));
  const previous = getMuscleWork(completed.filter(item => new Date(item.completedAt!) >= startPrevious && new Date(item.completedAt!) < startCurrent));
  const result: MuscleWorkSummary = {};
  for (const muscle of trackedMuscles) {
    result[muscle] = {
      directSets: (current[muscle]?.directSets ?? 0) + 0.5 * (previous[muscle]?.directSets ?? 0),
      indirectSets: (current[muscle]?.indirectSets ?? 0) + 0.5 * (previous[muscle]?.indirectSets ?? 0)
    };
  }
  return result;
}
function projectedDirect(muscle: MuscleGroup, selected: CatalogExercise[]): number {
  return selected.reduce((total, item) => total + (item.primaryMuscles.includes(muscle) ? (item.compound ? 3 : 2) : 0), 0);
}
function recentMusclePenalty(exercise: CatalogExercise, history: WorkoutHistoryEntry[]): number {
  const last = strengthHistory(history)[0];
  if (!last) return 0;
  const lastMuscles = new Set(last.sets.flatMap(set => exerciseCatalog.find(item => item.id === set.exerciseId)?.primaryMuscles ?? []));
  return exercise.primaryMuscles.reduce((penalty, muscle) => penalty + (lastMuscles.has(muscle) ? 10 : 0), 0);
}
function musclePriority(muscle: MuscleGroup, recentWork: MuscleWorkSummary): number {
  if (muscle === 'cardio' || muscle === 'forearms') return 0;
  const work = recentWork[muscle];
  const direct = work?.directSets ?? 0;
  const indirect = work?.indirectSets ?? 0;
  const effective = work ? getEffectiveSets(work) : 0;

  let priority = 0;
  if (direct === 0) priority += 30;
  else if (direct < 2) priority += 20;
  else if (direct < 4) priority += 11;
  else if (direct >= 8) priority -= 12;

  if (effective < 2) priority += 12;
  else if (effective < 4) priority += 7;
  else if (effective >= 8) priority -= 8;

  // Indirect work matters, but never substitutes completely for direct work.
  priority -= Math.min(6, indirect * 1.5);
  return priority;
}

function roleOf(exercise: CatalogExercise): Role | null {
  if (exercise.compound && lowerPatterns.has(exercise.movement)) return 'lower';
  if (exercise.compound && pushPatterns.has(exercise.movement)) return 'push';
  if (exercise.compound && pullPatterns.has(exercise.movement)) return 'pull';
  if (exercise.compound && exercise.mode !== 'cardio') return 'structural';
  return null;
}

function scoreExercise(
  exercise: CatalogExercise,
  selected: CatalogExercise[],
  plan: MainPlan,
  recentWork: MuscleWorkSummary,
  history: WorkoutHistoryEntry[],
  lowRecovery: boolean,
  directFocus: boolean
): number {
  let score = exercise.hypertrophyScore * 5 + exercise.fatLossScore * 3;
  score -= exercise.fatigueScore * (lowRecovery ? 6 : 2);

  for (const muscle of exercise.primaryMuscles) {
    score += musclePriority(muscle, recentWork) * (directFocus ? 1.4 : 1);
  }
  for (const muscle of exercise.secondaryMuscles) {
    score += musclePriority(muscle, recentWork) * 0.18;
  }

      // Projected coverage matters while constructing this very session.
    for (const muscle of exercise.primaryMuscles) {
      const projected = projectedDirect(muscle, selected);
      if (projected === 0) score += 12;
      else score -= projected * 9;
    }
    score -= recentMusclePenalty(exercise, history);
    // Labels influence close choices, but cannot override a real muscular deficit.
  if (labelBias[plan].movements.includes(exercise.movement)) score += 4;
  if (exercise.equipment.some(eq => labelBias[plan].equipment.includes(eq))) score += 2;

  score -= equipmentTransitionCost(exercise, selected) * 3;
  if (selected.some(item => item.primaryMuscles.some(muscle => exercise.primaryMuscles.includes(muscle)))) score -= 10;

  const exposure = recentExposure(exercise.id, history);
  if (exposure.lastIndex === 0) score -= 22;
  if (exposure.lastIndex === 1) score -= 5;
  score -= Math.max(0, exposure.count - 2) * 5;
  if (exposure.count === 1 || exposure.count === 2) score += 2;

  return score;
}

// Compound exercises with the same movement pattern are functional duplicates
// even when their equipment differs (e.g. dumbbell and kettlebell shoulder press).
function hasCompoundPatternDuplicate(exercise: CatalogExercise, selected: CatalogExercise[]): boolean {
  return exercise.compound && selected.some(item => item.compound && item.movement === exercise.movement);
}
function newMuscleCoverageBonus(exercise: CatalogExercise, selected: CatalogExercise[]): number {
  const covered = new Set(selected.flatMap(item => item.primaryMuscles));
  return exercise.primaryMuscles.reduce((bonus, muscle) => bonus + (covered.has(muscle) ? 0 : 14), 0);
}
function candidates(selected: CatalogExercise[]) {
  return exerciseCatalog.filter(exercise =>
    exercise.mode !== 'cardio' &&
    isExerciseAllowed(exercise.id) &&
      !selected.some(item => item.id === exercise.id) &&
    !hasCompoundPatternDuplicate(exercise, selected)
  );
}

function pickRole(
  role: Role,
  selected: CatalogExercise[],
  plan: MainPlan,
  recentWork: MuscleWorkSummary,
  history: WorkoutHistoryEntry[],
  lowRecovery: boolean
) {
  return candidates(selected)
    .filter(exercise => roleOf(exercise) === role)
    .sort((a, b) =>
      scoreExercise(b, selected, plan, recentWork, history, lowRecovery, false) -
      scoreExercise(a, selected, plan, recentWork, history, lowRecovery, false) ||
      a.id.localeCompare(b.id)
    )[0];
}

function pickBestStructural(
  selected: CatalogExercise[], plan: MainPlan,
  recentWork: MuscleWorkSummary, history: WorkoutHistoryEntry[], lowRecovery: boolean
) {
  return candidates(selected)
      .filter(exercise => exercise.compound)
    .sort((a, b) =>
      (scoreExercise(b, selected, plan, recentWork, history, lowRecovery, false) + newMuscleCoverageBonus(b, selected)) -
      (scoreExercise(a, selected, plan, recentWork, history, lowRecovery, false) + newMuscleCoverageBonus(a, selected)) ||
      a.id.localeCompare(b.id)
    )[0];
}

function plannedDirectSets(muscle: MuscleGroup, selected: CatalogExercise[]): number {
  return selected.reduce((total, exercise) =>
    total + (exercise.primaryMuscles.includes(muscle) ? 2 : 0), 0);
}

function pickDirectAccessory(
  recentWork: MuscleWorkSummary, selected: CatalogExercise[],
  plan: MainPlan = 'A', history: WorkoutHistoryEntry[] = getHistory(), lowRecovery = false
): CatalogExercise | undefined {
  const pool = candidates(selected)
    .filter(exercise => !exercise.compound && exercise.mode === 'reps' &&
      exercise.primaryMuscles.some(muscle => trackedMuscles.includes(muscle)));
  const unmet = new Set(trackedMuscles.filter(muscle =>
    muscle !== 'calves' && muscle !== 'shoulders' &&
    (recentWork[muscle]?.directSets ?? 0) + projectedDirect(muscle, selected) < 3
  ));
  const alternativeAvailable = pool.some(exercise => exercise.primaryMuscles.some(muscle => unmet.has(muscle)));
  return pool.map(exercise => {
              const projectedPenalty = exercise.primaryMuscles.reduce((total, muscle) => {
        const alreadyPlanned = plannedDirectSets(muscle, selected);
        // Once this plan already gives a lagging muscle ~2 direct sets, prefer another gap.
                  const recent = recentWork[muscle]?.directSets ?? 0;
          return total + (alreadyPlanned >= 2 ? 45 : 0) + (alreadyPlanned >= 4 ? 30 : 0)
            + (recent >= 2 ? 12 : 0) + (recent >= 4 ? 20 : 0);
      }, 0);
      return {
        exercise,
                  priority: scoreExercise(exercise, selected, plan, recentWork, history, lowRecovery, true) - projectedPenalty
            + (exercise.primaryMuscles.some(muscle => unmet.has(muscle)) ? 32 : 0)
            - (alternativeAvailable && exercise.primaryMuscles.includes('calves') ? 90 : 0)
            + (exercise.primaryMuscles.includes('core') && plannedDirectSets('core', selected) === 0 && (recentWork.core?.directSets ?? 0) < 2 ? 50 : 0)
      };
    })
    .filter(item => item.priority > 0)
    .sort((a, b) => b.priority - a.priority || a.exercise.id.localeCompare(b.exercise.id))[0]?.exercise;
}

export function getDirectAccessoryDiagnostic() {
  const history = getHistory();
      const recentWork = coverageHistory(history);
  const exercise = pickDirectAccessory(recentWork, [], 'A', history);
  if (!exercise) return null;
  return {
    exercise,
    muscles: exercise.primaryMuscles.map(muscle => ({
      muscle,
      directSets: recentWork[muscle]?.directSets ?? 0,
      indirectSets: recentWork[muscle]?.indirectSets ?? 0,
      effectiveSets: recentWork[muscle] ? getEffectiveSets(recentWork[muscle]!) : 0
    }))
  };
}

export function toWorkoutExercise(exercise: CatalogExercise, sets: number): Exercise {
  return {
    id: exercise.id, loadType: exercise.loadType, nameEs: exercise.nameEs, nameEn: exercise.nameEn,
    mode: exercise.mode, equipment: exercise.equipment, sets,
    reps: exercise.repRange ? `${exercise.repRange[0]}–${exercise.repRange[1]}` : undefined,
    workSeconds: exercise.workSeconds, restSeconds: exercise.restSeconds,
    weightSuggestion: exercise.weightSuggestion, coaching: exercise.coaching,
    exerciseDbQuery: exercise.visualFile, alternatives: []
  };
}

export function generateStrengthBlock(plan: MainPlan, duration: WorkoutDuration): Exercise[] {
  const history = getHistory();
    const recentWork = coverageHistory(history);
  const recovery = getRecoveryAdvice(getRecoveryEntries());
  const decision = getAdaptivePlanDecision();
  const lowRecovery = recovery.score < 0;
  const selected: CatalogExercise[] = [];

  // Hard guardrails: every session includes lower body, one push and one pull.
  for (const role of ['lower', 'push', 'pull'] as const) {
    const exercise = pickRole(role, selected, plan, recentWork, history, lowRecovery);
    if (exercise) selected.push(exercise);
  }

  // 45-minute sessions receive one additional compound selected by current need.
  if (duration === 45) {
    const hinge = selected.some(item => item.movement === 'hinge');
    const knee = selected.some(item => ['squat', 'lunge', 'step'].includes(item.movement));
    const quads = (recentWork.quadriceps?.directSets ?? 0) + projectedDirect('quadriceps', selected);
    const kneeOption = hinge && !knee && quads < 6
      ? candidates(selected).filter(item => item.compound && ['squat', 'lunge', 'step'].includes(item.movement))
          .sort((a, b) => scoreExercise(b, selected, plan, recentWork, history, lowRecovery, false)
            - scoreExercise(a, selected, plan, recentWork, history, lowRecovery, false) || a.id.localeCompare(b.id))[0]
      : undefined;
    const structural = kneeOption ?? pickBestStructural(selected, plan, recentWork, history, lowRecovery);
    if (structural) selected.push(structural);
  }

  // Corrective work is central, not leftover: 2 slots at 30 min, 3 slots at 45 min.
  const accessorySlots = duration === 45 ? 3 : 2;
  if (!lowRecovery) {
    for (let slot = 0; slot < accessorySlots; slot++) {
      const accessory = pickDirectAccessory(recentWork, selected, plan, history, lowRecovery);
      if (!accessory) break;
      selected.push(accessory);
    }
  } else {
    // Low recovery still gets one low-fatigue correction if available.
    const accessory = pickDirectAccessory(recentWork, selected, plan, history, true);
    if (accessory && accessory.fatigueScore <= 2) selected.push(accessory);
  }

  const normalSets = duration === 45 ? 3 : 2;
  const compoundSets = decision?.decision === 'accepted'
    ? Math.max(1, Math.round(normalSets * recovery.volumeFactor))
    : normalSets;
  const accessorySets = decision?.decision === 'accepted'
    ? Math.max(1, Math.round(2 * recovery.volumeFactor))
    : 2;

  return selected.map(exercise => toWorkoutExercise(exercise, exercise.compound ? compoundSets : accessorySets));
}

export function getCoachPlanExplanation(plan: MainPlan): string[] {
    const work = coverageHistory(getHistory());
  const recovery = getRecoveryAdvice(getRecoveryEntries());
  const gaps = trackedMuscles
    .filter(muscle => (work[muscle]?.directSets ?? 0) === 0)
    .sort((a, b) => musclePriority(b, work) - musclePriority(a, work));
  return [
    `Plan ${plan}: etiqueta de rotación; la selección real prioriza tu cobertura muscular reciente.`,
    gaps.length
      ? `Prioridades con baja cobertura entre esta semana y la anterior: ${gaps.slice(0, 5).join(', ')}.`
      : 'Hay trabajo directo registrado en los principales grupos musculares.',
    recovery.message,
    'La sesión conserva tren inferior, empuje y tirón, y utiliza los demás espacios para corregir déficits.'
  ];
}
