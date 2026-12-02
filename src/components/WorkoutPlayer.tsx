import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import type { Exercise } from '../types/workout';

interface Props { exercises: Exercise[]; onExit: () => void; }
type Phase = 'work' | 'rest' | 'confirm' | 'done';

const fmt = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export function WorkoutPlayer({ exercises, onExit }: Props) {
  const [index, setIndex] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [phase, setPhase] = useState<Phase>('work');
  const [paused, setPaused] = useState(false);
  const [reps, setReps] = useState(10);
  const ex = exercises[index];
  const initialSeconds = phase === 'rest' ? ex?.restSeconds ?? 0 : ex?.workSeconds ?? 0;
  const [seconds, setSeconds] = useState(initialSeconds);
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  const descriptor = useMemo(() => {
    if (!ex) return '';
    if (ex.mode === 'reps') return `${ex.reps} repeticiones`;
    return fmt(ex.workSeconds ?? 0);
  }, [ex]);

  useEffect(() => {
    const request = async () => {
      try { if ('wakeLock' in navigator) wakeLock.current = await navigator.wakeLock.request('screen'); } catch { /* optional */ }
    };
    request();
    return () => { wakeLock.current?.release(); };
  }, []);

  useEffect(() => {
    if (!ex || paused || phase === 'confirm' || phase === 'done' || ex.mode === 'reps' && phase === 'work') return;
    const id = window.setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [ex, paused, phase]);

  useEffect(() => {
    if (seconds !== 0 || paused || !ex) return;
    if (phase === 'work') setPhase('confirm');
    if (phase === 'rest') advanceAfterRest();
  }, [seconds, paused, phase, ex]);

  useEffect(() => {
    if (!ex) return;
    setSetNo(1); setPhase('work'); setPaused(false); setSeconds(ex.workSeconds ?? 0); setReps(parseInt(ex.reps ?? '10', 10) || 10);
  }, [index]);

  const beginRest = () => {
    if (ex.restSeconds <= 0) return advanceAfterRest();
    setPhase('rest'); setSeconds(ex.restSeconds); setPaused(false);
  };

  const advanceAfterRest = () => {
    if (setNo < ex.sets) {
      setSetNo(s => s + 1); setPhase('work'); setSeconds(ex.workSeconds ?? 0);
    } else if (index < exercises.length - 1) setIndex(i => i + 1);
    else setPhase('done');
  };

  const completeSet = () => setPhase('confirm');
  if (!ex || phase === 'done') return <main className="player centered"><div><div className="success">✓</div><h1>Entrenamiento completado</h1><p>Excelente. La próxima sesión usará estos resultados para ajustar la carga.</p><button className="primary" onClick={onExit}>Guardar y terminar</button></div></main>;

  return <main className="player">
    <header className="player-head"><button className="ghost" onClick={onExit}>Salir</button><span>{index + 1}/{exercises.length}</span><button className="ghost" onClick={() => setIndex(Math.min(index + 1, exercises.length - 1))}><SkipForward size={18}/></button></header>
    <section className="exercise-card">
      <div className="pill">{phase === 'rest' ? 'DESCANSO AUTOMÁTICO' : ex.mode.toUpperCase()}</div>
      <h1>{phase === 'rest' ? 'Recupera y prepárate' : ex.nameEs}</h1>
      <p className="english">{phase === 'rest' ? `Siguiente: ${ex.nameEs}` : ex.nameEn}</p>
      <div className="visual"><div className="silhouette">{ex.mode === 'cardio' ? '🏃' : ex.mode === 'timer' ? '⏱️' : '🏋️'}</div><small>GIF de ExerciseDB se conectará aquí</small></div>
      {phase === 'rest' || ex.mode !== 'reps' ? <div className="clock">{fmt(seconds)}</div> : <div className="rep-target">{descriptor}</div>}
      <div className="setline">Serie {setNo} de {ex.sets}</div>
      {ex.cardio && phase !== 'rest' && <div className="machine-settings">
        <strong>{ex.cardio.machine}</strong><span>Modo <b>{ex.cardio.program}</b></span>
        {ex.cardio.speedKph && <span>Velocidad <b>{ex.cardio.speedKph} km/h</b></span>}
        {ex.cardio.inclinePercent !== undefined && <span>Inclinación <b>{ex.cardio.inclinePercent}%</b></span>}
        {ex.cardio.resistance && <span>Resistencia <b>{ex.cardio.resistance}</b></span>}
      </div>}
      {phase === 'confirm' ? <div className="confirm"><h2>{ex.mode === 'reps' ? 'Confirma tus repeticiones' : 'Bloque completado'}</h2>
        {ex.mode === 'reps' && <div className="stepper"><button onClick={() => setReps(r => Math.max(0, r-1))}>−</button><strong>{reps}</strong><button onClick={() => setReps(r => r+1)}>+</button></div>}
        <button className="primary" onClick={beginRest}>Confirmar y descansar</button></div>
      : <div className="controls">
          {(ex.mode !== 'reps' || phase === 'rest') && <button className="round" onClick={() => setPaused(p => !p)}>{paused ? <Play/> : <Pause/>}</button>}
          {ex.mode === 'reps' && phase === 'work' && <button className="primary" onClick={completeSet}>Terminé la serie</button>}
          <button className="round small" onClick={() => setSeconds(initialSeconds)}><RotateCcw/></button>
        </div>}
      {phase !== 'rest' && <ul className="cues">{ex.coaching.map(c => <li key={c}>{c}</li>)}</ul>}
      {phase !== 'rest' && <button className="replace">Reemplazar ejercicio</button>}
    </section>
  </main>;
}
