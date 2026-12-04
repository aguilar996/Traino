import type {
  RecoveryEntry,
  RecoveryLevel,
  SessionEffort
} from '../types/recovery';

export interface RecoveryAdvice {
  score: number;
  loadFactor: number;
  volumeFactor: number;
  message: string;
}

const recoveryScore: Record<RecoveryLevel, number> = {
  recovered: 2,
  'somewhat-fatigued': 0,
  'very-fatigued': -2
};

const effortScore: Record<SessionEffort, number> = {
  easy: 1,
  good: 0,
  hard: -1,
  'very-hard': -2
};

export function getLatestRecoveryEntry(
  entries: RecoveryEntry[]
): RecoveryEntry | undefined {
  return [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .find(entry => entry.recovery || entry.effort);
}

export function getRecoveryAdvice(
  entries: RecoveryEntry[]
): RecoveryAdvice {
  const latest = getLatestRecoveryEntry(entries);

  if (!latest) {
    return {
      score: 0,
      loadFactor: 1,
      volumeFactor: 1,
      message: 'Sin datos recientes de recuperación. Mantén el plan normal.'
    };
  }

  const score =
    (latest.recovery ? recoveryScore[latest.recovery] : 0) +
    (latest.effort ? effortScore[latest.effort] : 0);

  if (score <= -3) {
    return {
      score,
      loadFactor: 0.9,
      volumeFactor: 0.67,
      message:
        'Recuperación baja. Reduce aproximadamente 10% la carga y un tercio del volumen.'
    };
  }

  if (score < 0) {
    return {
      score,
      loadFactor: 1,
      volumeFactor: 0.8,
      message:
        'Hay fatiga acumulada. Mantén la carga y reduce ligeramente el volumen.'
    };
  }

  if (score >= 2) {
    return {
      score,
      loadFactor: 1,
      volumeFactor: 1,
      message:
        'Buena recuperación. Mantén el plan y permite la progresión normal.'
    };
  }

  return {
    score,
    loadFactor: 1,
    volumeFactor: 1,
    message:
      'Recuperación suficiente. Mantén el entrenamiento planificado.'
  };
}
