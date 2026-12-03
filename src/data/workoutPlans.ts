import type { Exercise } from '../types/workout';
import { generateStrengthBlock } from '../coach/workoutGenerator';
export type PlanId='A'|'B'|'C'|'OPTIONAL'; export type WorkoutDuration=30|45;
export interface WorkoutPlan{id:PlanId;name:string;subtitle:string;duration:WorkoutDuration;exercises:Exercise[]}
const treadmill=(finish=false):Exercise=>({id:finish?'treadmill-finisher':'treadmill-warmup',nameEs:finish?'Final en caminadora inclinada':'Calentamiento en caminadora',loadType:'none',nameEn:finish?'Incline Treadmill Finisher':'Treadmill Warm-up',mode:'cardio',equipment:['treadmill'],sets:1,workSeconds:finish?300:240,restSeconds:finish?0:20,coaching:['Camina erguido y sin sostenerte','Mantén un ritmo controlado'],cardio:{machine:'Precor Treadmill',program:'MANUAL',speedKph:finish?5.5:5.2,inclinePercent:finish?6:3},alternatives:[]});
const elliptical=(finish=false):Exercise=>({id:finish?'elliptical-finisher':'elliptical-warmup',nameEs:finish?'Final en elíptica':'Calentamiento en elíptica',loadType:'none',nameEn:finish?'Elliptical Finisher':'Elliptical Warm-up',mode:'cardio',equipment:['elliptical'],sets:1,workSeconds:finish?300:240,restSeconds:finish?0:20,coaching:['Mantén el torso alto','Usa ritmo continuo'],cardio:{machine:'Precor EFX Elliptical',program:'MANUAL',resistance:finish?8:5,crossRamp:finish?16:12},alternatives:[]});
export function buildWorkoutPlan(id:PlanId,duration:WorkoutDuration):WorkoutPlan{
 const names={A:['Full Body A','Fuerza base · Piernas, pecho y espalda'],B:['Full Body B','Espalda, hombros y trabajo unilateral'],C:['Full Body C','Fuerza completa + acondicionamiento'],OPTIONAL:['Cardio + Core opcional','Objetivo semanal alcanzado · Sesión ligera']} as const;
 if(id==='OPTIONAL')return{id,name:names[id][0],subtitle:names[id][1],duration,exercises:[elliptical(),...generateStrengthBlock('B',30).filter(x=>x.id==='dead-bug'||x.mode==='timer').slice(0,2),elliptical(true)]};
 const warm=id==='B'?elliptical():treadmill(); const finish=id==='B'?elliptical(true):treadmill(true);
 return{id,name:names[id][0],subtitle:names[id][1],duration,exercises:[warm,...generateStrengthBlock(id,duration),finish]};
}
