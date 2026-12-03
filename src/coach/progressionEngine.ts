import type { SetResult } from '../types/history';

export interface ProgressionAdvice {
  lastSummary: string;
  recommendedWeight?: number;
  unit?: 'lb' | 'kg';
  message: string;
}

export function getProgressionAdvice(lastSets: SetResult[], repMin = 8, repMax = 12): ProgressionAdvice | null {
  if (!lastSets.length) return null;
  const reps = lastSets.map(set => set.reps).filter((value): value is number => typeof value === 'number');
  const weighted = lastSets.filter(set => typeof set.weightValue === 'number');
  const weight = weighted[0]?.weightValue;
  const unit = weighted[0]?.weightUnit;
  const lastSummary = `${weight ? `${weight} ${unit ?? 'lb'} · ` : ''}${reps.join(' / ')} reps`;
  if (!reps.length) return { lastSummary, message: 'Repite el bloque e intenta mantener una técnica sólida.' };
  if (weight && reps.every(rep => rep >= repMax)) {
    const step = unit === 'kg' ? 2.5 : 5;
    return { lastSummary, recommendedWeight: weight + step, unit, message: `Completaste el máximo del rango. Prueba ${weight + step} ${unit ?? 'lb'}.` };
  }
  if (weight && reps.filter(rep => rep < repMin).length >= 2) {
    const step = unit === 'kg' ? 2.5 : 5;
    return { lastSummary, recommendedWeight: Math.max(step, weight - step), unit, message: `Dos series quedaron bajo ${repMin}. Prueba ${Math.max(step, weight-step)} ${unit ?? 'lb'} con buena técnica.` };
  }
  return { lastSummary, recommendedWeight: weight, unit, message: `Mantén ${weight ? `${weight} ${unit ?? 'lb'}` : 'la misma carga'} e intenta acercarte a ${repMax} reps por serie.` };
}
