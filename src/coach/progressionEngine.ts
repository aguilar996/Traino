import type { SetResult } from '../types/history';
import type { Exercise } from '../types/workout';
import { closestAvailableLoad, stepAvailableLoad } from './loadEngine';

export interface ProgressionAdvice { lastSummary:string; recommendedWeight?:number; unit?:'lb'|'kg'; displayLabel?:string; message:string; }
export function getProgressionAdvice(lastSets:SetResult[], exercise?:Exercise, repMin=8, repMax=12):ProgressionAdvice|null {
  if(!lastSets.length)return null;
  const reps=lastSets.map(s=>s.reps).filter((x):x is number=>typeof x==='number');
  const weighted=lastSets.filter(s=>typeof s.weightValue==='number');
  const raw=weighted[0]?.weightValue; const unit=weighted[0]?.weightUnit;
  const current=exercise&&raw!==undefined?closestAvailableLoad(exercise,raw):undefined;
  const weight=current?.value ?? raw;
  const lastSummary=`${current?.label ?? (weight?`${weight} ${unit??'lb'}`:'')}${reps.length?` · ${reps.join(' / ')} reps`:''}`;
  if(!reps.length)return{lastSummary,message:'Repite el bloque con técnica sólida.'};
  if(exercise&&weight!==undefined&&reps.every(r=>r>=repMax)){const next=stepAvailableLoad(exercise,weight,1);return{lastSummary,recommendedWeight:next?.value??weight,unit:next?.unit??unit,displayLabel:next?.label,message:next&&next.value!==weight?`Completaste el máximo. Prueba ${next.label}.`:'Mantén la carga máxima disponible.'};}
  if(exercise&&weight!==undefined&&reps.filter(r=>r<repMin).length>=2){const prev=stepAvailableLoad(exercise,weight,-1);return{lastSummary,recommendedWeight:prev?.value??weight,unit:prev?.unit??unit,displayLabel:prev?.label,message:`Dos series quedaron bajo ${repMin}. Prueba ${prev?.label??'la carga anterior'}.`};}
  return{lastSummary,recommendedWeight:weight,unit,displayLabel:current?.label,message:`Mantén ${current?.label??'la misma carga'} e intenta acercarte a ${repMax} reps por serie.`};
}
