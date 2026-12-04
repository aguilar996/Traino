import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, Dumbbell, Flame, Play, Settings, TrendingDown } from 'lucide-react';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import { buildWorkoutPlan, type WorkoutDuration } from './data/workoutPlans';
import { getHistory } from './storage/history';
import { getContinuousPlan } from './coach/continuousPlanner';
import { WeeklyDots } from './components/WeeklyDots';
import { VolumeReview } from './components/VolumeReview';
import { ExerciseSettings } from './components/ExerciseSettings';

export default function App() {
  const [training, setTraining] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [duration, setDuration] = useState<WorkoutDuration>(() => Number(localStorage.getItem('traino-duration')) === 45 ? 45 : 30);
  const status = useMemo(() => getContinuousPlan(getHistory()), [historyVersion]);
  const weeklyDone = Math.min(status.main, 3);
  const optional = status.main >= 3;
  const planId = optional ? 'OPTIONAL' : status.next;
  const plan = useMemo(() => buildWorkoutPlan(planId, duration), [planId, duration]);
  const refreshWeekly = () => setHistoryVersion(n => n + 1);
  useEffect(() => { if (!training) refreshWeekly(); }, [training]);
  const changeDuration = (value: WorkoutDuration) => { setDuration(value); localStorage.setItem('traino-duration', String(value)); };

  if (training) return <WorkoutPlayer exercises={plan.exercises} workoutName={plan.name} onExit={() => { setTraining(false); refreshWeekly(); }} />;

  return <main className="app-shell">
    <header className="hero"><div><span className="eyebrow">TRAINO</span><h1>Hola, JD</h1><p>Tu primera etapa: consistencia, pérdida de grasa y fuerza.</p></div><div className="avatar">JD</div></header>
    <section className="week-card"><div><span>ESTA SEMANA</span><h2>{weeklyDone} de 3 sesiones</h2></div><WeeklyDots main={status.main} optional={status.optional} /></section>
    {optional && <section className="goal-reached"><strong>✓ Objetivo semanal alcanzado</strong><span>La siguiente sesión es opcional y no avanza la rotación A/B/C.</span></section>}
    <section className="today">
      <div className="today-top"><span className="pill">{optional ? 'SESIÓN OPCIONAL' : `SIGUIENTE EN ROTACIÓN · ${status.next}`}</span><span>{duration} min</span></div>
      <h2>{plan.name}</h2><p>{plan.subtitle}</p>
      <div className="tags"><span><Dumbbell size={16}/> Full body</span><span><Flame size={16}/> Grasa + músculo</span></div>
      <div className="duration-picker" aria-label="Duración del entrenamiento"><span><Clock3 size={16}/> Duración</span><div><button className={duration===30?'active':''} onClick={() => changeDuration(30)}>30 min</button><button className={duration===45?'active':''} onClick={() => changeDuration(45)}>45 min</button></div></div>
      <button className="start" onClick={() => setTraining(true)}><Play fill="currentColor"/> {optional ? 'Comenzar sesión opcional' : 'Comenzar entrenamiento'}</button>
    </section>
    <section className="stats"><article><TrendingDown/><div><small>PESO INICIAL</small><strong>92.5 kg</strong></div></article><article><CalendarDays/><div><small>PLAN ACTUAL</small><strong>{duration} min · {weeklyDone}/3</strong></div></article></section>
    <section><h3>Plan de adaptación</h3><div className="roadmap"><div className={duration===30?'active':''}>Base <b>30 min</b></div><div className={duration===45?'active':''}>Progresión <b>45 min</b></div></div></section>
    <VolumeReview />
    <ExerciseSettings />
    <nav><button className="active"><Flame/>Inicio</button><button><Dumbbell/>Entrenar</button><button><CalendarDays/>Plan</button><button><Settings/>Ajustes</button></nav>
  </main>;
}
