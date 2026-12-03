import type { CatalogExercise } from '../types/catalog';
export function equipmentTransitionCost(candidate:CatalogExercise, selected:CatalogExercise[]):number{
  if(!selected.length)return 0;
  const current=new Set(selected.flatMap(x=>x.equipment));
  const overlap=candidate.equipment.filter(x=>current.has(x)).length;
  return candidate.equipment.length-overlap;
}
