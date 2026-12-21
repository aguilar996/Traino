import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getHistory, getCloudSyncStatus } from '../storage/history';
import { getMuscleWork } from '../coach/muscleWork';
import type { MuscleGroup } from '../types/catalog';
import './TrainingCalendar.css';

type View = 'week' | 'month';
const zone = 'America/Toronto';
const weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const muscles: { id: MuscleGroup; label: string }[] = [
  { id: 'chest', label: 'Pecho' }, { id: 'back', label: 'Espalda' },
  { id: 'shoulders', label: 'Hombros' }, { id: 'quadriceps', label: 'Cuádriceps' },
  { id: 'hamstrings', label: 'Isquiotibiales' }, { id: 'glutes', label: 'Glúteos' },
  { id: 'core', label: 'Core' }, { id: 'biceps', label: 'Bíceps' },
  { id: 'triceps', label: 'Tríceps' }, { id: 'calves', label: 'Pantorrillas' }
];
const dayKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? '00';
  return `${part('year')}-${part('month')}-${part('day')}`;
};
const fromKey = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (date: Date, days: number) => { const result = new Date(date); result.setDate(result.getDate() + days); return result; };
const monday = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));
const monthStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1, 12);
const labelDate = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('es-CA', options);

export function TrainingCalendar({ historyVersion }: { historyVersion: number }) {
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState(() => fromKey(dayKey(new Date())));
  const today = fromKey(dayKey(new Date()));
  const currentPeriod = view === 'week' ? monday(today) : monthStart(today);
  const periodStart = view === 'week' ? monday(anchor) : monthStart(anchor);
  const periodEnd = view === 'week' ? addDays(periodStart, 7) : new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 1, 12);
  const isCurrent = periodStart.getTime() >= currentPeriod.getTime();
  const days = useMemo(() => {
    const first = view === 'week' ? periodStart : monday(periodStart);
    const length = view === 'week' ? 7 : Math.ceil((((periodStart.getDay() + 6) % 7) + new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0).getDate()) / 7) * 7;
    return Array.from({ length: length }, (_, i) => addDays(first, i));
  }, [view, periodStart.getTime(), periodEnd.getTime()]);
  const history = useMemo(() => getHistory(), [historyVersion]);
  const completed = useMemo(() => history.filter(workout => workout.completedAt && workout.sets.length > 0), [history]);
  const marked = useMemo(() => new Map<string, number>(completed.reduce((map, workout) => {
    const key = dayKey(new Date(workout.completedAt!));
    map.set(key, (map.get(key) ?? 0) + 1);
    return map;
  }, new Map<string, number>())), [completed]);
  const periodWorkouts = completed.filter(workout => {
    const key = dayKey(new Date(workout.completedAt!));
    return key >= dayKey(periodStart) && key < dayKey(periodEnd);
  });
  const work = getMuscleWork(periodWorkouts);
  const periodDays = view === 'week' ? 7 : new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0).getDate();
  const weeklyFactor = view === 'week' ? 1 : 7 / periodDays;
  const countDays = new Set(periodWorkouts.map(w => dayKey(new Date(w.completedAt!)))).size;
  const changePeriod = (direction: number) => setAnchor(current => view === 'week'
    ? addDays(monday(current), direction * 7)
    : new Date(current.getFullYear(), current.getMonth() + direction, 1, 12));
  const selectView = (next: View) => { setView(next); setAnchor(current => fromKey(dayKey(current))); };
  const title = view === 'week'
    ? `${labelDate(periodStart, { day: 'numeric', month: 'short' })} – ${labelDate(addDays(periodEnd, -1), { day: 'numeric', month: 'short', year: 'numeric' })}`
    : labelDate(periodStart, { month: 'long', year: 'numeric' });
  const status = getCloudSyncStatus();
  return <section className="traino-calendar" aria-label="Calendario e historial de entrenamientos">
    <div className="tc-heading"><div><span className="eyebrow">TU HISTORIAL</span><h2>Calendario de entrenamiento</h2></div>
      <div className="tc-toggle" role="group" aria-label="Vista del calendario">
        <button type="button" aria-pressed={view === 'week'} onClick={() => selectView('week')}>Semana</button>
        <button type="button" aria-pressed={view === 'month'} onClick={() => selectView('month')}>Mes</button>
      </div></div>
    <div className="tc-nav"><button type="button" onClick={() => changePeriod(-1)} aria-label={view === 'week' ? 'Semana anterior' : 'Mes anterior'}><ChevronLeft size={20}/></button>
      <strong>{title}</strong>
      <button type="button" onClick={() => changePeriod(1)} disabled={isCurrent} aria-label={view === 'week' ? 'Semana siguiente' : 'Mes siguiente'}><ChevronRight size={20}/></button></div>
    <div className="tc-grid" role="group" aria-label="Días de entrenamiento">
      {weekdays.map((day, i) => <span className="tc-weekday" key={i}>{day}</span>)}
      {days.map(day => {
        const key = dayKey(day);
        const outside = view === 'month' && day.getMonth() !== periodStart.getMonth();
        const count = marked.get(key) ?? 0;
        return <div key={key} className={`tc-day ${outside ? 'outside' : ''} ${count ? 'trained' : ''} ${key === dayKey(today) ? 'today' : ''}`}
          aria-label={`${labelDate(day, { day: 'numeric', month: 'long' })}: ${count} entrenamiento(s)`}>
          <span>{day.getDate()}</span>{count > 0 && <span className="tc-mark" aria-hidden="true"/>}
        </div>;
      })}
    </div>
    <div className="tc-summary"><span><b>{countDays}</b> {countDays === 1 ? 'día entrenado' : 'días entrenados'}</span><span><b>{periodWorkouts.length}</b> {periodWorkouts.length === 1 ? 'sesión' : 'sesiones'}</span></div>
    {status === 'loading' || status === 'unavailable' ? <p className="tc-note" role="status">{status === 'loading' ? 'Recuperando historial de Traino Cloud…' : 'Cloud no disponible. Mostrando el historial local recuperado.'}</p> : null}
    <div className="tc-muscles"><h3>Series directas por músculo {view === 'week' ? '(semana seleccionada)' : '(promedio semanal del mes)'}</h3>
      <p className="tc-note">{view === 'week' ? 'Series registradas en estos 7 días.' : `Series del mes ÷ ${periodDays} días × 7. ${isCurrent ? 'Mes en curso: datos parciales.' : 'Equivalente por 7 días calendario.'}`}</p>
      <div className="tc-muscle-grid">{muscles.map(muscle => <div className="tc-muscle" key={muscle.id}><span>{muscle.label}</span><strong>{((work[muscle.id]?.directSets ?? 0) * weeklyFactor).toFixed(1)}</strong></div>)}</div>
      <p className="tc-note">Solo series directas realmente registradas; el cardio no cuenta como serie muscular.</p>
    </div>
  </section>;
}
