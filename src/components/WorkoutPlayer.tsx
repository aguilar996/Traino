import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import type { Exercise } from '../types/workout';
import { ExerciseVisual } from './ExerciseVisual';

interface Props { exercises: Exercise[]; onExit: () => void; }
type Phase = 'ready' | 'work' | 'rest' | 'confirm' | 'done';

const fmt = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const equipmentNames: Record<string,string> = { dumbbells:'Mancuernas', bench:'Banco ajustable', bodyweight:'Peso corporal', treadmill:'Precor Treadmill', elliptical:'Precor EFX Elliptical', hoist:'HOIST V4' };

export function WorkoutPlayer({ exercises, onExit }: Props) {
  const [index, setIndex] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [phase, setPhase] = useState<Phase>('ready');
  const [paused, setPaused] = useState(true);
  const [reps, setReps] = useState(10);
  const ex = exercises[index];
  const [seconds, setSeconds] = useState(ex?.workSeconds ?? 0);
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  const descriptor = useMemo(() => ex?.mode === 'reps' ? `${ex.reps} repeticiones` : fmt(ex?.workSeconds ?? 0), [ex]);

  useEffect(() => {
    const request = async () => { try { if ('wakeLock' in navigator) wakeLock.current = await navigator.wakeLock.request('screen'); } catch {} };
    request(); return () => { wakeLock.current?.release(); };
  }, []);

  useEffect(() => {
    if (!ex || paused || phase !== 'work' && phase !== 'rest' || ex.mode === 'reps' && phase === 'work') return;
    const id = window.setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [ex, paused, phase]);

  useEffect(() => {
    if (seconds !== 0 || paused || !ex) return;
    if (phase === 'work') setPhase('confirm');
    if (phase === 'rest') prepareNext();
  }, [seconds, paused, phase, ex]);

  useEffect(() => {
    if (!ex) return;
    setSetNo(1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); setReps(parseInt(ex.reps ?? '10', 10) || 10);
  }, [index]);

  const start = () => { setPhase('work'); setPaused(false); setSeconds(ex.workSeconds ?? 0); };
  const goBack = () => {
    if (
  index === 0 &&
  setNo === 1 &&
  phase === 'ready'
) {
  onExit();
  return;
}
    if (phase === 'rest' || phase === 'confirm') { setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (setNo > 1) { setSetNo(s => s - 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (index > 0) { const previous = exercises[index - 1]; setIndex(i => i - 1); setSetNo(previous.sets); setPhase('ready'); setPaused(true); setSeconds(previous.workSeconds ?? 0); }
  };
  const goForward = () => {
    if (setNo < ex.sets) {
      setSetNo(n => n + 1);
      setPhase('ready');
      setPaused(true);
      setSeconds(ex.workSeconds ?? 0);
      return;
    }
    if (index < exercises.length - 1) {
      setIndex(i => i + 1);
      return;
    }
    setPhase('done');
  };
  const beginRest = () => {
    if (ex.restSeconds <= 0) return prepareNext();
    setPhase('rest'); setSeconds(ex.restSeconds); setPaused(false);
  };
  const prepareNext = () => {
    if (setNo < ex.sets) { setSetNo(s => s + 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); }
    else if (index < exercises.length - 1) setIndex(i => i + 1);
    else setPhase('done');
  };

  if (!ex || phase === 'done') return <main className="player centered"><div><div className="success">✓</div><h1>Entrenamiento completado</h1><p>Excelente. La próxima sesión usará estos resultados para ajustar la carga.</p><button className="primary" onClick={onExit}>Guardar y terminar</button></div></main>;

  return <main className="player">
    <header className="player-head"><button className="ghost" onClick={goBack} ><ArrowLeft size={18}/> Volver</button><div className="workout-progress" aria-label={`Ejercicio ${index + 1} de ${exercises.length}`}>{exercises.map((item, i) => (<div className="progress-node-wrap" key={item.id}><span className={`progress-node ${i < index ? 'complete' : i === index ? 'current' : ''}`} />{i < exercises.length - 1 && <span className={`progress-line ${i < index ? 'complete' : ''}`} />}</div>))}</div><button className="ghost" onClick={goForward} disabled={index === exercises.length - 1 && setNo === ex.sets}><span>Siguiente</span><SkipForward size={18}/></button></header>
    <section className="exercise-card">
      <div className="pill">{phase === 'rest' ? 'DESCANSO AUTOMÁTICO' : phase === 'ready' ? 'PREPÁRATE' : ex.mode.toUpperCase()}</div>
      <h1>{phase === 'rest' ? 'Recupera y prepárate' : ex.nameEs}</h1>
      <p className="english">{phase === 'rest' ? `Siguiente: ${ex.nameEs}` : ex.nameEn}</p>
      <div className={`visual ${phase === 'rest' ? 'rest-visual' : ''}`}>{phase === 'rest' ? <div className="rest-focus"><small>DESCANSO</small><div className="rest-clock">{fmt(seconds)}</div><p>{setNo < ex.sets ? `Siguiente: ${ex.nameEs} · Serie ${setNo + 1}/${ex.sets}` : index < exercises.length - 1 ? `Siguiente: ${exercises[index + 1].nameEs}` : 'Último descanso'}</p></div> : <ExerciseVisual query={ex.exerciseDbQuery} fallback={ex.nameEs} />}</div>

      {phase !== 'rest' && <div className="machine-settings">
        <strong>Equipo necesario</strong><span style={{gridColumn:'1/-1'}}><b>{ex.equipment.map(e => equipmentNames[e] ?? e).join(' + ')}</b></span>
        <span>Peso recomendado<b>{ex.weightSuggestion ?? (ex.mode === 'cardio' ? 'Sin peso' : 'Peso corporal')}</b></span>
        <span>Objetivo<b>{descriptor}</b></span>
      </div>}

      {phase !== 'rest' && (ex.mode !== 'reps' ? <div className="clock">{fmt(seconds)}</div> : <div className="rep-target">{descriptor}</div>)}
      <div className="set-progress" aria-label={`Serie ${setNo} de ${ex.sets}`}>{Array.from({ length: ex.sets }).map((_, i) => (<span key={i} className={`set-dot ${i < setNo ? 'filled' : ''}`} />))}</div>

      {ex.cardio && phase !== 'rest' && <div className="machine-settings"><strong>{ex.cardio.machine}</strong><span>Modo<b>{ex.cardio.program}</b></span>{ex.cardio.speedKph && <span>Velocidad<b>{ex.cardio.speedKph} km/h</b></span>}{ex.cardio.inclinePercent !== undefined && <span>Inclinación<b>{ex.cardio.inclinePercent}%</b></span>}{ex.cardio.resistance && <span>Resistencia<b>{ex.cardio.resistance}</b></span>}</div>}

      {phase === 'ready' && <button className="primary" onClick={start}><Play fill="currentColor"/> Comenzar</button>}
      {phase === 'confirm' && <div className="confirm"><h2>{ex.mode === 'reps' ? 'Confirma tus repeticiones' : 'Bloque completado'}</h2>{ex.mode === 'reps' && <div className="stepper"><button onClick={() => setReps(r => Math.max(0,r-1))}>−</button><strong>{reps}</strong><button onClick={() => setReps(r => r+1)}>+</button></div>}<button className="primary" onClick={beginRest}>Confirmar y descansar</button></div>}
      {phase === 'work' && <div className="controls">{ex.mode !== 'reps' ? <button className="round" onClick={() => setPaused(p => !p)}>{paused ? <Play/> : <Pause/>}</button> : <button className="primary" onClick={() => setPhase('confirm')}>Terminé la serie</button>}<button className="round small" onClick={() => setSeconds(ex.workSeconds ?? 0)}><RotateCcw/></button></div>}
      {phase === 'rest' && <div className="controls"><button className="round" onClick={() => setPaused(p=>!p)}>{paused?<Play/>:<Pause/>}</button><button className="round small" onClick={() => setSeconds(ex.restSeconds)}><RotateCcw/></button></div>}

      {phase !== 'rest' && <ul className="cues">{ex.coaching.map(c => <li key={c}>{c}</li>)}</ul>}
      {phase !== 'rest' && <button className="replace" onClick={() => alert('Sustituciones inteligentes llegan en la siguiente fase.')}>Reemplazar ejercicio</button>}
    </section>
  </main>;
}
