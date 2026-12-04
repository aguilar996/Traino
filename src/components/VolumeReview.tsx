import { useState } from 'react';
import { analyzeVolume } from '../coach/volumeManager';
import { getHistory } from '../storage/history';
import { getRecoveryEntries, saveEffort, saveRecovery } from '../storage/recovery';
import type { RecoveryLevel, SessionEffort } from '../types/recovery';

const muscleNames: Record<string,string> = { chest:'Pecho',back:'Espalda',shoulders:'Hombros',quadriceps:'Cuádriceps',hamstrings:'Isquiotibiales',glutes:'Glúteos',core:'Core',biceps:'Bíceps',triceps:'Tríceps',calves:'Pantorrillas' };
export function VolumeReview() {
  const [refresh, setRefresh] = useState(0);
  const report = analyzeVolume(getHistory(), getRecoveryEntries());
  const today = getRecoveryEntries().find(x => x.date === new Date().toLocaleDateString('en-CA'));
  const selectRecovery = (level: RecoveryLevel) => { saveRecovery(level); setRefresh(x => x + 1); };
  const selectEffort = (level: SessionEffort) => { saveEffort(level); setRefresh(x => x + 1); };
  void refresh;
  return <section className="volume-review">
    <h2>Revisión de entrenamiento · últimos 14 días</h2>
    <p>{report.completedWorkouts} sesiones completas. {report.recommendation}</p>
    <h3>Series directas por músculo (promedio semanal)</h3>
    <div className="volume-grid">{report.muscles.map(m => <div key={m.muscle}><span>{muscleNames[m.muscle] ?? m.muscle}</span><strong>{m.averagePerWeek.toFixed(1)}</strong></div>)}</div>
    <h3>¿Cómo te encuentras hoy?</h3>
    <div className="volume-choices">{([['recovered','Recuperado'],['somewhat-fatigued','Algo fatigado'],['very-fatigued','Muy fatigado']] as const).map(([key,label]) => <button type="button" aria-pressed={today?.recovery === key} key={key} onClick={() => selectRecovery(key)}>{label}</button>)}</div>
    <h3>¿Cómo estuvo tu última sesión?</h3>
    <div className="volume-choices">{([['easy','Fácil'],['good','Bien'],['hard','Difícil'],['very-hard','Muy difícil']] as const).map(([key,label]) => <button type="button" aria-pressed={today?.effort === key} key={key} onClick={() => selectEffort(key)}>{label}</button>)}</div>
    <small>Modo análisis: ninguna recomendación modifica automáticamente tus entrenamientos.</small>
  </section>;
}
