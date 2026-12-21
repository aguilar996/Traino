import { useMemo } from 'react';
import type { Exercise } from '../types/workout';
import type { MuscleGroup } from '../types/catalog';
import { exerciseCatalog } from '../data/exercises';
import { getMuscleWork } from '../coach/muscleWork';
import { getHistory } from '../storage/history';
import { getOptionalDecision } from '../data/workoutPlans';

interface Props { exercises: Exercise[]; historyVersion: number; planId?: string; }
const groups: { id: MuscleGroup; label: string }[] = [
  { id: 'chest', label: 'Pecho' }, { id: 'back', label: 'Espalda' },
  { id: 'shoulders', label: 'Hombros' }, { id: 'quadriceps', label: 'Cuádriceps' },
  { id: 'hamstrings', label: 'Isquiotibiales' }, { id: 'glutes', label: 'Glúteos' },
  { id: 'core', label: 'Core' }, { id: 'biceps', label: 'Bíceps' },
  { id: 'triceps', label: 'Tríceps' }, { id: 'calves', label: 'Pantorrillas' }
];
const catalog = new Map(exerciseCatalog.map(item => [item.id, item]));
const card: React.CSSProperties = { background: '#10283a', border: '1px solid #29465b', borderRadius: 16, padding: 16, marginTop: 12 };
const muted: React.CSSProperties = { color: '#b1c8d6', fontSize: 14 };
export function NextWorkoutPreview({ exercises, historyVersion, planId }: Props) {
  const report = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    monday.setHours(0, 0, 0, 0);
    const previousMonday = new Date(monday);
    previousMonday.setDate(monday.getDate() - 7);
    const completed = getHistory().filter(item => item.completedAt);
    const current = getMuscleWork(completed.filter(item => new Date(item.completedAt!) >= monday && new Date(item.completedAt!) <= now));
    const previous = getMuscleWork(completed.filter(item => new Date(item.completedAt!) >= previousMonday && new Date(item.completedAt!) < monday));
    const projected = new Map<MuscleGroup, number>();
    for (const ex of exercises) {
      const item = catalog.get(ex.id);
      if (!item || item.mode === 'cardio') continue;
      for (const muscle of item.primaryMuscles) projected.set(muscle, (projected.get(muscle) ?? 0) + ex.sets);
    }
    const rows = groups.map(group => {
      const thisWeek = current[group.id]?.directSets ?? 0;
      const lastWeek = previous[group.id]?.directSets ?? 0;
      const planned = projected.get(group.id) ?? 0;
      return { ...group, thisWeek, lastWeek, planned, weighted: thisWeek + lastWeek * 0.5 };
    });
    const focus = rows.filter(row => row.planned > 0).sort((a, b) => a.weighted - b.weighted).slice(0, 3);
    return { rows, focus, completedCount: completed.length };
  }, [exercises, historyVersion]);
  return <section aria-label="Vista previa Smart Coach" style={{ marginTop: 20 }}>
    {planId === 'OPTIONAL' && <OptionalDecisionCard />}
    <div style={card}>
      <strong style={{ fontSize: 20 }}>🧠 Enfoque del entrenamiento propuesto</strong>
      <p style={muted}>Basado en sesiones completadas de esta semana y la anterior. La semana anterior pesa un 50% en la prioridad.</p>
      {report.focus.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {report.focus.map(item => <span key={item.id} style={{ background: '#165a4b', color: '#b7ffe0', borderRadius: 9, padding: '9px 12px', fontWeight: 700 }}>{item.label} · +{item.planned} series previstas</span>)}
      </div> : <p>No hay ejercicios de fuerza disponibles en esta propuesta.</p>}
      <p style={muted}>Las prioridades mostradas son cobertura observada, no una explicación exacta de cada puntuación interna del generador.</p>
    </div>
    <div style={card}>
      <strong style={{ fontSize: 20 }}>Vista previa del entrenamiento</strong>
      <p style={muted}>Consulta sin comenzar ni guardar una sesión.</p>
      {exercises.map((ex, index) => {
        const item = catalog.get(ex.id);
        const muscles = item?.primaryMuscles.map(m => groups.find(g => g.id === m)?.label ?? m).join(', ') ?? '';
        return <div key={`${ex.id}-${index}`} style={{ padding: '12px 0', borderBottom: index === exercises.length - 1 ? 'none' : '1px solid #29465b' }}>
          <strong style={{ fontSize: 17 }}>{index + 1}. {ex.nameEs}</strong>
          <div style={muted}>{ex.mode === 'cardio' ? 'Cardio' : `${ex.sets} series · ${muscles || 'Trabajo complementario'}`}</div>
        </div>;
      })}
    </div>
    <div style={card}>
      <strong style={{ fontSize: 20 }}>Cobertura muscular</strong>
      <p style={muted}>Series directas: semana actual / anterior / previstas. La vista previa no cuenta como entrenamiento realizado.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) repeat(3, 52px)', gap: '10px 5px', fontSize: 14, alignItems: 'center' }}>
        <span>Músculo</span><span>Esta</span><span>Ant.</span><span>Plan</span>
        {report.rows.map(row => <div key={row.id} style={{ display: 'contents' }}>
          <span>{row.label}</span><span>{row.thisWeek}</span><span>{row.lastWeek}</span><strong style={{ color: '#67e7ae' }}>{row.planned}</strong>
        </div>)}
      </div>
      {report.completedCount === 0 && <p style={muted}>Sin sesiones completadas en el historial local de esta cuenta.</p>}
    </div>
  </section>;
}

function OptionalDecisionCard() {
  const decision = getOptionalDecision();
  const names = { recovery: 'Recuperación activa', core: 'Core + cardio', balance: 'Equilibrio muscular', conditioning: 'Acondicionamiento' };
  return <div style={card}>
    <strong style={{ fontSize: 20 }}>🔍 ¿Por qué esta sesión opcional?</strong>
    <p><strong>Tipo:</strong> {names[decision.variant]}</p>
    <p style={muted}><strong>Motivo real:</strong> {decision.reason}</p>
    <p style={muted}>Recuperación: {decision.recoveryScore} · Core ponderado: {decision.coreWeightedSets.toFixed(1)} series · Umbral core: 3</p>
    {decision.gaps.length > 0 && <p style={muted}>Otros grupos bajo 3 series ponderadas: {decision.gaps.map(g => `${g.muscle} (${g.weightedSets.toFixed(1)})`).join(', ')}</p>}
  </div>;
}
