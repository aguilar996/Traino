import { useState } from 'react';
import { CalendarDays, Dumbbell, Flame, Play, Settings, TrendingDown } from 'lucide-react';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import { starterWorkout } from './data/workout';

export default function App() {
  const [training, setTraining] = useState(false);
  if (training) return <WorkoutPlayer exercises={starterWorkout} onExit={() => setTraining(false)} />;
  return <main className="app-shell">
    <header className="hero"><div><span className="eyebrow">MY COACH</span><h1>Hola, Juan</h1><p>Tu primera etapa: consistencia, pérdida de grasa y fuerza.</p></div><div className="avatar">JA</div></header>
    <section className="week-card"><div><span>ESTA SEMANA</span><h2>0 de 3 sesiones</h2></div><div className="rings"><i></i><i></i><i></i></div></section>
    <section className="today"><div className="today-top"><span className="pill">RECOMENDADO HOY</span><span>30 min</span></div><h2>Full Body Foundation</h2><p>Fuerza de cuerpo completo + caminadora inclinada</p>
      <div className="tags"><span><Dumbbell size={16}/> Mancuernas</span><span><Flame size={16}/> Grasa + músculo</span></div>
      <button className="start" onClick={() => setTraining(true)}><Play fill="currentColor"/> Comenzar entrenamiento</button>
    </section>
    <section className="stats"><article><TrendingDown/><div><small>PESO INICIAL</small><strong>92.5 kg</strong></div></article><article><CalendarDays/><div><small>PLAN</small><strong>3 días / semana</strong></div></article></section>
    <section><h3>Plan de adaptación</h3><div className="roadmap"><div className="active">Semanas 1–2 <b>30 min</b></div><div>Desde semana 3 <b>45 min</b></div></div></section>
    <nav><button className="active"><Flame/>Inicio</button><button><Dumbbell/>Entrenar</button><button><CalendarDays/>Plan</button><button><Settings/>Ajustes</button></nav>
  </main>;
}
