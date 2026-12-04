import { exerciseCatalog } from '../data/exercises';
import type { CatalogExercise, MovementPattern } from '../types/catalog';
import type { Exercise } from '../types/workout';
import type { PlanId, WorkoutDuration } from '../data/workoutPlans';
import { equipmentTransitionCost } from './equipmentOptimizer';
import { isExerciseAllowed } from '../storage/exerciseAvailability'; import { getRecoveryEntries } from '../storage/recovery'; import { getAdaptivePlanDecision } from '../storage/adaptivePlan'; import { getRecoveryAdvice } from './recoveryEngine'; import { getHistory } from '../storage/history'; import { getRecentMuscleWork, getEffectiveSets } from './muscleWork';

const requirements:Record<Exclude<PlanId,'OPTIONAL'>,MovementPattern[]>={
 A:['squat','horizontal-push','horizontal-pull','hinge','core-anti-extension'],
 B:['lunge','vertical-pull','vertical-push','horizontal-pull','core-anti-extension'],
 C:['step','horizontal-push','horizontal-pull','hinge','core-flexion']
};
const emphasis:Record<Exclude<PlanId,'OPTIONAL'>,string[]>={A:['dumbbells','bench'],B:['hoist','dumbbells'],C:['hoist','plyobox']};

function score(
 x: CatalogExercise,
 selected: CatalogExercise[],
 plan: Exclude<PlanId, 'OPTIONAL'>,
 recentWork: ReturnType<typeof getRecentMuscleWork>
) {
  let n =
    x.hypertrophyScore * 5 +
    x.fatLossScore * 3 -
    x.fatigueScore * 2;

  n += x.equipment.some(eq => emphasis[plan].includes(eq)) ? 10 : 0;

  n -= equipmentTransitionCost(x, selected) * 5;

  n -= selected.some(s =>
    s.primaryMuscles.some(m => x.primaryMuscles.includes(m))
  )
    ? 8
    : 0;

const weeklyWork = recentWork;

  for (const muscle of x.primaryMuscles) {
    const work = weeklyWork[muscle];

    if (!work || work.directSets === 0) {
      n += 12;
      continue;
    }

    const effectiveSets = getEffectiveSets(work);

    if (effectiveSets < 4) {
      n += 8;
    } else if (effectiveSets < 8) {
      n += 3;
    } else if (effectiveSets >= 12) {
      n -= 8;
    }
  }

  return n;
}
function pick(
 pattern: MovementPattern,
 selected: CatalogExercise[],
 plan: Exclude<PlanId, 'OPTIONAL'>,
 recentWork: ReturnType<typeof getRecentMuscleWork>
) {

 return exerciseCatalog
  .filter(x =>
   x.movement === pattern &&
   isExerciseAllowed(x.id) &&
   !selected.some(s => s.id === x.id)
  )
  .sort((a, b) =>
   score(b, selected, plan, recentWork) -
   score(a, selected, plan, recentWork)
  )[0];

}

function toExercise(x:CatalogExercise,sets:number):Exercise{return{id:x.id,loadType:x.loadType,nameEs:x.nameEs,nameEn:x.nameEn,mode:x.mode,equipment:x.equipment,sets,reps:x.repRange?`${x.repRange[0]}–${x.repRange[1]}`:undefined,workSeconds:x.workSeconds,restSeconds:x.restSeconds,weightSuggestion:x.weightSuggestion,coaching:x.coaching,exerciseDbQuery:x.visualFile,alternatives:[]}}
export function generateStrengthBlock(
  plan: Exclude<PlanId, 'OPTIONAL'>,
  duration: WorkoutDuration
): Exercise[] {

 const selected: CatalogExercise[] = [];

const recentWork = getRecentMuscleWork(getHistory(), 7);

for (const pattern of requirements[plan]) {

 const x = pick(pattern, selected, plan, recentWork);

 if (x) selected.push(x);

}
  const normalSets = duration === 45 ? 3 : 2;

  const decision = getAdaptivePlanDecision();

  if (decision?.decision !== 'accepted') {
    return selected.map(x => toExercise(x, normalSets));
  }

  const advice = getRecoveryAdvice(getRecoveryEntries());

  const adjustedSets = Math.max(
    2,
    Math.round(normalSets * advice.volumeFactor)
  );

  return selected.map(x => toExercise(x, adjustedSets));
}
