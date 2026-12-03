import { dumbbellWeightsLb, hoistV4Plates, kettlebellWeightsLb, medicineBallWeightsLb } from '../data/equipment';
import type { Exercise } from '../types/workout';

export interface LoadSelection { value: number; unit: 'lb' | 'kg'; label: string; }

const closestIndex = (values: readonly number[], current: number) => values.reduce((best, value, index) => Math.abs(value-current) < Math.abs(values[best]-current) ? index : best, 0);
const move = (values: readonly number[], current: number, direction: -1|1) => values[Math.max(0, Math.min(values.length-1, closestIndex(values,current)+direction))];

export function availableLoads(exercise: Exercise): LoadSelection[] {
  if (exercise.loadType === 'machine') return hoistV4Plates.map(p => ({ value:p.kg, unit:'kg' as const, label:`${p.lb} lb / ${p.kg} kg · Placa ${p.plate}` }));
  if (exercise.equipment.includes('kettlebell')) return kettlebellWeightsLb.map(value => ({ value, unit:'lb' as const, label:`${value} lb` }));
  if (exercise.equipment.includes('medicineball')) return medicineBallWeightsLb.map(value => ({ value, unit:'lb' as const, label:`${value} lb` }));
  return dumbbellWeightsLb.map(value => ({ value, unit:'lb' as const, label:`${value} lb${exercise.unilateral === false ? ' por mano' : ''}` }));
}
export function closestAvailableLoad(exercise:Exercise, value:number):LoadSelection|undefined { const loads=availableLoads(exercise); return loads.reduce((best,x)=>!best||Math.abs(x.value-value)<Math.abs(best.value-value)?x:best,undefined as LoadSelection|undefined); }
export function stepAvailableLoad(exercise:Exercise,current:number,direction:-1|1):LoadSelection|undefined {
  const loads=availableLoads(exercise); if(!loads.length)return undefined;
  const values=loads.map(x=>x.value); const value=move(values,current,direction); return loads.find(x=>x.value===value);
}
export function formatLoad(exercise:Exercise,value:number):string { return closestAvailableLoad(exercise,value)?.label ?? `${value} lb`; }
