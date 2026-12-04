import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, Dumbbell, Flame, Play, Settings, TrendingDown } from 'lucide-react';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import { buildWorkoutPlan, type WorkoutDuration } from './data/workoutPlans';
import { getCompletedThisWeek } from './storage/history';
import { getWeeklyRecommendation } from './coach/weeklyPlanner';
import { VolumeReview } from './components/VolumeReview';
import { ExerciseSettings } from './components/ExerciseSettings';

export default function App() {
  const [training, setTraining] = useState(false);
  const [weeklyTotal, setWeeklyTotal] = useState(() => getCompletedThisWeek());
  const [duration, setDuration] = useState<WorkoutDuration>(() => Number(localStorage.getItem('traino-duration')) === 45 ? 45 : 30);
  const weeklyDone = Math.min(weeklyTotal, 3);
  const recommendation = useMemo(() => getWeeklyRecommendation(weeklyTotal), [weeklyTotal]);
  const plan = useMemo(() => buildWorkoutPlan(recommendation.planId, duration), [recommendation.planId, duration]);
  const refreshWeekly = () => setWeeklyTotal(getCompletedThisWeek());

  useEffect(() => { if (!training) refreshWeekly(); }, [training]);
  const changeDuration = (value: WorkoutDuration) => { setDuration(value); localStorage.setItem('traino-duration', String(value)); };

  if (training) return <WorkoutPlayer exercises={plan.exercises} onExit={() => { setTraining(false); setTimeout(refreshWeekly, 0); }} />;

  return <main className="app-shell">
    <header className="hero"><div><span className="eyebrow">TRAINO</span><h1>Hola, JD</h1><p>Tu primera etapa: consistencia, pérdida de grasa y fuerza.</p></div><div className="avatar">JD</div></header>
    <section className="week-card"><div><span>ESTA SEMANA</span><h2>{weeklyDone} de 3 sesiones</h2></div><div className="rings">{[0,1,2].map(i => <i key={i} style={i < weeklyDone ? {borderColor:'#5ce1a6',background:'#5ce1a6'} : undefined}></i>)}</div></section>

    {recommendation.targetReached && <section className="goal-reached"><strong>✓ Objetivo semanal alcanzado</strong><span>La siguiente sesión es opcional y de menor carga.</span></section>}

    <section className="today">
      <div className="today-top"><span className="pill">{recommendation.label}</span><span>{duration} min</span></div>
      <h2>{plan.name}</h2><p>{plan.subtitle}</p>
      <div className="tags"><span><Dumbbell size={16}/> Full body</span><span><Flame size={16}/> Grasa + músculo</span></div>
      <div className="duration-picker" aria-label="Duración del entrenamiento"><span><Clock3 size={16}/> Duración</span><div><button className={duration===30?'active':''} onClick={() => changeDuration(30)}>30 min</button><button className={duration===45?'active':''} onClick={() => changeDuration(45)}>45 min</button></div></div>
      <button className="start" onClick={() => setTraining(true)}><Play fill="currentColor"/> {recommendation.targetReached ? 'Comenzar sesión opcional' : 'Comenzar entrenamiento'}</button>
    </section>

    <section className="stats"><article><TrendingDown/><div><small>PESO INICIAL</small><strong>92.5 kg</strong></div></article><article><CalendarDays/><div><small>PLAN ACTUAL</small><strong>{duration} min · {weeklyDone}/3</strong></div></article></section>
 <section><h3>Plan de adaptación</h3><div className="roadmap"><div className={duration===30?'active':''}>Base <b>30 min</b></div><div className={duration===45?'active':''}>Progresión <b>45 min</b></div></div></section>

<VolumeReview />
<ExerciseSettings />
<nav><button className="active"><Flame/>Inicio</button><button><Dumbbell/>Entrenar</button><button><CalendarDays/>Plan</button><button><Settings/>Ajustes</button></nav>

</main>;

}
