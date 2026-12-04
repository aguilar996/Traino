import { exerciseCatalog } from '../data/exercises';
import type { WorkoutHistoryEntry } from '../types/history';
export interface MuscleCoverage { muscle:string; direct:number; indirect:number; }
export function getMuscleCoverage(history:WorkoutHistoryEntry[], now=new Date()):MuscleCoverage[] {
 const since=now.getTime()-14*86400000;
 const totals=new Map<string,{direct:number;indirect:number}>();
 const catalog=new Map(exerciseCatalog.map(e=>[e.id,e]));
 for(const workout of history){if(!workout.completedAt||Date.parse(workout.completedAt)<since)continue;
  for(const set of workout.sets){const exercise=catalog.get(set.exerciseId);if(!exercise)continue;
   for(const muscle of exercise.primaryMuscles){const x=totals.get(muscle)??{direct:0,indirect:0};x.direct++;totals.set(muscle,x)}
   for(const muscle of exercise.secondaryMuscles){if(exercise.primaryMuscles.includes(muscle))continue;const x=totals.get(muscle)??{direct:0,indirect:0};x.indirect++;totals.set(muscle,x)}
  }
 }
 return [...totals].map(([muscle,v])=>({muscle,...v})).sort((a,b)=>a.direct-b.direct);
}
