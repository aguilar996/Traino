import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import type { Exercise } from '../types/workout';
import type { CatalogExercise } from '../types/catalog';
import { ExerciseVisual } from './ExerciseVisual';
import { getHoistSetup } from '../data/hoistSetups';
import { findReplacements, type ReplacementReason } from '../coach/replacementEngine';
import { completeWorkout, getLastSets, recordSet, startWorkout } from '../storage/history';
import { getProgressionAdvice } from '../coach/progressionEngine';
import { closestAvailableLoad, formatLoad, stepAvailableLoad } from '../coach/loadEngine';
import { getRecoveryAdvice } from '../coach/recoveryEngine';
import { getRecoveryEntries } from '../storage/recovery';
import { getAdaptivePlanDecision } from '../storage/adaptivePlan';
import { plyoBoxHeightsIn } from '../data/equipment';

interface Props { exercises: Exercise[]; onExit: () => void; workoutName?: string; }
type Phase = 'ready' | 'work' | 'rest' | 'confirm' | 'done';
const fmt = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const equipmentNames: Record<string, string> = {
  dumbbells: 'Mancuernas', bench: 'Banco ajustable', bodyweight: 'Peso corporal',
  treadmill: 'Caminadora Precor', elliptical: 'Elíptica Precor', hoist: 'HOIST V4',
  kettlebell: 'Kettlebell', medicineball: 'Balón medicinal', stabilityball: 'Balón de estabilidad',
  plyobox: 'Cajón pliométrico', powertower: 'Power Tower', bike: 'Bicicleta de spinning', rower: 'Remo Concept2'
};
const compact = { display: 'grid', gap: 10 } as const;
const detailsStyle = { border: '1px solid rgba(127,127,127,.25)', borderRadius: 12, padding: '12px 14px', marginTop: 10 } as const;
const summaryStyle = { cursor: 'pointer', fontWeight: 650, padding: '3px 0' } as const;

export function WorkoutPlayer({ exercises, onExit, workoutName = 'Full Body Foundation' }: Props) {
  const [sessionExercises, setSessionExercises] = useState(exercises);
  const [index, setIndex] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [phase, setPhase] = useState<Phase>('ready');
  const [paused, setPaused] = useState(true);
  const [reps, setReps] = useState(10);
  const [weightValue, setWeightValue] = useState(20);
  const [weightUnit, setWeightUnit] = useState<'lb' | 'kg'>('lb');
  const [boxHeightIn, setBoxHeightIn] = useState<number>(16);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceReason, setReplaceReason] = useState<ReplacementReason | null>(null);
  const ex = sessionExercises[index];
  const [seconds, setSeconds] = useState(ex?.workSeconds ?? 0);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const workoutId = useRef<string | null>(null);
  const descriptor = useMemo(() => ex?.mode === 'reps' ? `${ex.reps} repeticiones` : fmt(ex?.workSeconds ?? 0), [ex]);
  const lastSets = useMemo(() => getLastSets(ex?.id ?? ''), [ex?.id]);
  const usesLoad = ex?.loadType === 'external' || ex?.loadType === 'machine';
  const progression = useMemo(() => ex && usesLoad ? getProgressionAdvice(lastSets, ex) : null, [ex, lastSets, usesLoad]);
  const hoistSetup = ex?.equipment.includes('hoist') ? getHoistSetup(ex.id) : null;
  const replacementOptions = useMemo(() => ex && replaceReason ? findReplacements(ex.id, replaceReason) : [], [ex, replaceReason]);

  useEffect(() => {
    const request = async () => { try { if ('wakeLock' in navigator) wakeLock.current = await navigator.wakeLock.request('screen'); } catch { /* optional */ } };
    void request();
    return () => { void wakeLock.current?.release(); };
  }, []);

  useEffect(() => {
    if (!ex || paused || (phase !== 'work' && phase !== 'rest') || (ex.mode === 'reps' && phase === 'work')) return;
    const id = window.setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [ex, paused, phase]);

  const prepareNext = () => {
    if (!ex) return;
    if (setNo < ex.sets) {
      setSetNo(s => s + 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0);
    } else if (index < sessionExercises.length - 1) {
      setIndex(i => i + 1);
    } else {
      setPhase('done'); setPaused(true);
    }
  };

  useEffect(() => {
    if (seconds !== 0 || paused || !ex) return;
    if (phase === 'work') { setPhase('confirm'); setPaused(true); }
    if (phase === 'rest') prepareNext();
  }, [seconds, paused, phase, ex]);

  useEffect(() => {
    if (!ex) return;
    setSetNo(1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0);
    setReps(parseInt(ex.reps ?? '10', 10) || 10);
    const advice = getProgressionAdvice(getLastSets(ex.id), ex);
    const suggested = advice?.recommendedWeight ?? Number(ex.weightSuggestion?.match(/\d+(?:\.\d+)?/)?.[0] ?? 20);
    const decision = getAdaptivePlanDecision();
    const recovery = getRecoveryAdvice(getRecoveryEntries());
    let adjusted = suggested;
    if (decision?.decision === 'accepted' && recovery.loadFactor < 1 && (ex.loadType === 'external' || ex.loadType === 'machine')) {
      adjusted = closestAvailableLoad(ex, suggested * recovery.loadFactor)?.value ?? suggested;
    }
    setWeightValue(adjusted);
    setWeightUnit(ex.equipment.includes('hoist') ? 'kg' : 'lb');
    setReplaceOpen(false); setReplaceReason(null);
  }, [index, sessionExercises]);

  const ensureWorkout = () => { if (!workoutId.current) workoutId.current = startWorkout(workoutName); return workoutId.current; };
  const start = () => { ensureWorkout(); setPhase('work'); setPaused(false); setSeconds(ex.workSeconds ?? 0); };
  const goBack = () => {
    if (index === 0 && setNo === 1) { setPaused(true); onExit(); return; }
    if (phase === 'rest' || phase === 'confirm') { setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (setNo > 1) { setSetNo(s => s - 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (index > 0) { const previous = sessionExercises[index - 1]; setIndex(i => i - 1); setSetNo(previous.sets); setPhase('ready'); setPaused(true); setSeconds(previous.workSeconds ?? 0); }
  };
  const recordCurrentSet = () => {
    recordSet(ensureWorkout(), {
      exerciseId: ex.id, exerciseName: ex.nameEs, setNumber: setNo,
      reps: ex.mode === 'reps' ? reps : undefined,
      weightText: usesLoad ? `${weightValue} ${weightUnit}` : undefined,
      weightValue: usesLoad ? weightValue : undefined,
      weightUnit: usesLoad ? weightUnit : undefined,
      completedAt: new Date().toISOString()
    });
  };
  const beginRest = () => {
    if (ex.restSeconds <= 0) { prepareNext(); return; }
    setPhase('rest'); setSeconds(ex.restSeconds); setPaused(false);
  };
  const confirmAndRest = () => { recordCurrentSet(); beginRest(); };
  const finishTimerEarly = () => { setSeconds(0); setPaused(true); setPhase('confirm'); };
  const goForward = () => {
    if (phase === 'work' && ex.mode !== 'reps') { prepareNext(); return; }
    if (phase === 'confirm') { confirmAndRest(); return; }
    if (phase === 'rest') { prepareNext(); return; }
    if (setNo < ex.sets) { setSetNo(n => n + 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (index < sessionExercises.length - 1) { setIndex(i => i + 1); return; }
    setPhase('done');
  };
  const catalogToWorkoutExercise = (item: CatalogExercise): Exercise => ({
    id: item.id, loadType: item.loadType, nameEs: item.nameEs, nameEn: item.nameEn, mode: item.mode,
    equipment: item.equipment, sets: item.defaultSets,
    reps: item.repRange ? `${item.repRange[0]}–${item.repRange[1]}` : undefined,
    workSeconds: item.workSeconds, restSeconds: item.restSeconds, weightSuggestion: item.weightSuggestion,
    coaching: item.coaching, exerciseDbQuery: item.visualFile, alternatives: []
  });
  const chooseReplacement = (item: CatalogExercise) => {
    const replacement = catalogToWorkoutExercise(item);
    if (ex.mode === 'cardio' && item.movement === 'cardio') {
      replacement.workSeconds = ex.workSeconds; replacement.sets = ex.sets; replacement.restSeconds = ex.restSeconds;
      const machines = { treadmill: 'Precor Treadmill', elliptical: 'Precor EFX Elliptical', bike: 'Stationary Bike', rower: 'Rowing Machine' } as const;
      const machine = item.equipment.find(eq => eq in machines) as keyof typeof machines | undefined;
      if (machine) replacement.cardio = { machine: machines[machine], program: 'MANUAL' };
    }
    setSessionExercises(current => current.map((old, i) => i === index ? replacement : old));
    setPhase('ready'); setPaused(true); setSeconds(replacement.workSeconds ?? 0);
    setReps(parseInt(replacement.reps ?? '10', 10) || 10);
    setReplaceOpen(false); setReplaceReason(null);
  };
  const saveAndExit = () => { if (workoutId.current) completeWorkout(workoutId.current); onExit(); };

  if (!ex || phase === 'done') return (
    <main className="player centered"><div><div className="success">✓</div><h1>Entrenamiento completado</h1>
      <p>Excelente. La próxima sesión utilizará tus resultados para ajustar la carga.</p>
      <button type="button" className="primary" onClick={saveAndExit}>Guardar y terminar</button>
    </div></main>
  );

  return <main className="player">
    <header className="player-head">
      <button type="button" className="ghost" onClick={goBack}><ArrowLeft size={18}/> Volver</button>
      <div className="workout-progress" aria-label={`Ejercicio ${index + 1} de ${sessionExercises.length}`}>
        {sessionExercises.map((item, i) => <div className="progress-node-wrap" key={`${item.id}-${i}`}>
          <span className={`progress-node ${i < index ? 'complete' : i === index ? 'current' : ''}`} />
          {i < sessionExercises.length - 1 && <span className={`progress-line ${i < index ? 'complete' : ''}`} />}
        </div>)}
      </div>
      <button type="button" className="ghost" onClick={goForward}><span>Siguiente</span><SkipForward size={18}/></button>
    </header>

    <section className="exercise-card" style={{ paddingBottom: 20 }}>
      <div className="pill">{phase === 'rest' ? 'DESCANSO' : phase === 'ready' ? 'PREPÁRATE' : ex.mode.toUpperCase()}</div>
      <h1>{phase === 'rest' ? 'Recupera y prepárate' : ex.nameEs}</h1>
      <p className="english">{phase === 'rest' ? `Siguiente: ${ex.nameEs}` : ex.nameEn}</p>
      <div style={{ fontSize: 13, opacity: .85, marginBottom: 8 }}>Ejercicio {index + 1}/{sessionExercises.length} · Serie {setNo}/{ex.sets}</div>

      {phase !== 'rest' && <div className="machine-settings" style={{ marginBottom: 10 }}>
        <strong>Equipo y objetivo</strong>
        <span className="full-span"><b>{ex.equipment.map(eq => equipmentNames[eq] ?? eq).join(' + ')}</b></span>
        <span className="full-span">Objetivo <b>{descriptor}</b></span>
      </div>}

      {phase === 'rest' ? <div className="rest-focus" style={{ padding: '12px 0' }}>
        <small>DESCANSO</small><div className="rest-clock">{fmt(seconds)}</div>
        <p>{setNo < ex.sets ? `Siguiente: serie ${setNo + 1}/${ex.sets}` : index < sessionExercises.length - 1 ? `Siguiente: ${sessionExercises[index + 1].nameEs}` : 'Último descanso'}</p>
      </div> : <>
        {ex.mode === 'reps' && usesLoad && <div className="weight-panel" style={{ marginBottom: 10 }}>
          <span>Peso usado</span>
          <div className="weight-stepper">
            <button type="button" aria-label="Reducir peso" onClick={() => setWeightValue(v => stepAvailableLoad(ex, v, -1)?.value ?? v)}>−</button>
            <strong>{formatLoad(ex, weightValue)}</strong>
            <button type="button" aria-label="Aumentar peso" onClick={() => setWeightValue(v => stepAvailableLoad(ex, v, 1)?.value ?? v)}>+</button>
          </div>
        </div>}
        {ex.equipment.includes('plyobox') && <div className="weight-panel" style={{ marginBottom: 10 }}>
          <span>Altura del cajón</span>
          <div className="box-height-options">{plyoBoxHeightsIn.map(height =>
            <button type="button" key={height} className={boxHeightIn === height ? 'active' : ''} onClick={() => setBoxHeightIn(height)}>{height}&quot;</button>
          )}</div>
        </div>}
        {ex.mode !== 'reps' ? <div className="clock" style={{ margin: '10px 0' }}>{fmt(seconds)}</div>
          : <div className="rep-target" style={{ margin: '10px 0' }}>{descriptor}</div>}
        <div className="set-progress" aria-label={`Serie ${setNo} de ${ex.sets}`}>
          {Array.from({ length: ex.sets }).map((_, i) => <span key={i} className={`set-dot ${i < setNo ? 'filled' : ''}`} />)}
        </div>
      </>}

      <div style={{ ...compact, marginTop: 10 }}>
        {phase === 'ready' && <button type="button" className="primary" onClick={start}><Play fill="currentColor"/> Comenzar</button>}
        {phase === 'confirm' && <div className="confirm"><h2>{ex.mode === 'reps' ? 'Confirma tus repeticiones' : 'Bloque completado'}</h2>
          {ex.mode === 'reps' && <div className="stepper">
            <button type="button" aria-label="Reducir repeticiones" onClick={() => setReps(r => Math.max(0, r - 1))}>−</button>
            <strong>{reps}</strong><button type="button" aria-label="Aumentar repeticiones" onClick={() => setReps(r => r + 1)}>+</button>
          </div>}
          <button type="button" className="primary" onClick={confirmAndRest}>Confirmar y descansar</button>
        </div>}
        {phase === 'work' && <div className="controls">
          {ex.mode !== 'reps' ? <>
            <button type="button" className="round" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Reanudar timer' : 'Pausar timer'}>{paused ? <Play/> : <Pause/>}</button>
            <button type="button" className="round fast-forward" onClick={finishTimerEarly} aria-label="Terminar timer ahora"><FastForward/></button>
          </> : <button type="button" className="primary" onClick={() => { setPhase('confirm'); setPaused(true); }}>Terminé la serie</button>}
          {ex.mode !== 'reps' && <button type="button" className="round small" onClick={() => setSeconds(ex.workSeconds ?? 0)} aria-label="Reiniciar timer"><RotateCcw/></button>}
        </div>}
        {phase === 'rest' && <div className="controls">
          <button type="button" className="round" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Reanudar descanso' : 'Pausar descanso'}>{paused ? <Play/> : <Pause/>}</button>
          <button type="button" className="round fast-forward" onClick={prepareNext} aria-label="Saltar descanso"><SkipForward/></button>
          <button type="button" className="round small" onClick={() => setSeconds(ex.restSeconds)} aria-label="Reiniciar descanso"><RotateCcw/></button>
        </div>}
      </div>

      {phase !== 'rest' && <div style={{ marginTop: 14 }}>
        <details key={`visual-${ex.id}`} style={detailsStyle}>
          <summary style={summaryStyle}>▶ Demostración visual</summary>
          <div style={{ marginTop: 10 }}><ExerciseVisual query={ex.exerciseDbQuery} fallback={ex.nameEs} mode={ex.mode}/></div>
        </details>
        <details key={`technique-${ex.id}`} style={detailsStyle}>
          <summary style={summaryStyle}>Técnica e instrucciones</summary>
          <ul className="cues">{ex.coaching.map((cue, i) => <li key={i}>{cue}</li>)}</ul>
          {ex.equipment.includes('plyobox') && <p>Empieza con 16&quot;. No aumentes altura y carga al mismo tiempo.</p>}
        </details>
        {ex.equipment.includes('hoist') && <details key={`hoist-${ex.id}`} style={detailsStyle}>
          <summary style={summaryStyle}>Preparación HOIST V4</summary>
          {hoistSetup ? <div className="machine-settings" style={{ marginTop: 10 }}>
            <strong>Estación: {{ 'high-pulley': 'Polea alta', 'mid-pulley': 'Polea media', 'low-pulley': 'Polea baja', 'press-arms': 'Brazos de press', 'leg-module': 'Módulo de piernas' }[hoistSetup.station]}</strong>
            <span className="full-span">Accesorio <b>{hoistSetup.attachment}</b></span>
            <ol className="full-span">{hoistSetup.preparation.map((step, i) => <li key={i}>{step}</li>)}</ol>
          </div> : <p>Configuración específica pendiente de validar. Consulta las instrucciones de técnica.</p>}
        </details>}
        {ex.cardio && <details key={`cardio-${ex.id}`} style={detailsStyle}>
          <summary style={summaryStyle}>Configuración de cardio</summary>
          <div className="machine-settings"><strong>{ex.cardio.machine}</strong>
            <span>Modo <b>{ex.cardio.program}</b></span>
            {ex.cardio.speedKph !== undefined && <span>Velocidad <b>{ex.cardio.speedKph} km/h</b></span>}
            {ex.cardio.inclinePercent !== undefined && <span>Inclinación <b>{ex.cardio.inclinePercent}%</b></span>}
            {ex.cardio.resistance !== undefined && <span>Resistencia <b>{ex.cardio.resistance}</b></span>}
          </div>
        </details>}
        {lastSets.length > 0 && <details key={`history-${ex.id}`} style={detailsStyle}>
          <summary style={summaryStyle}>Última sesión y progresión</summary>
          <div className="progression-card"><div className="last-sets">{lastSets.map(set => <div key={`${set.exerciseId}-${set.setNumber}`}>
            <span>Serie {set.setNumber}</span><b>{set.reps ?? '—'} reps{set.weightValue != null ? ` · ${set.weightValue} ${set.weightUnit ?? 'lb'}` : ''}</b>
          </div>)}</div>
            {progression && <div className="today-goal"><small>HOY</small>
              <strong>{progression.recommendedWeight ?? weightValue} {progression.unit ?? weightUnit}</strong>
              <p>{progression.message}</p>
            </div>}
          </div>
        </details>}
        <details style={detailsStyle}>
          <summary style={summaryStyle}>Cambiar ejercicio</summary>
          <p>Si el equipo está ocupado o necesitas otra variante, busca una alternativa.</p>
          <button type="button" className="replace" onClick={() => { setReplaceOpen(true); setReplaceReason(null); }}>Reemplazar ejercicio</button>
        </details>
      </div>}
    </section>

    {replaceOpen && <div className="replace-overlay" role="dialog" aria-modal="true" aria-label="Reemplazar ejercicio">
      <div className="replace-sheet">
        <button type="button" className="replace-close" onClick={() => setReplaceOpen(false)} aria-label="Cerrar"><X/></button>
        <h2>Reemplazar {ex.nameEs}</h2>
        {!replaceReason ? <><p>¿Por qué quieres cambiarlo?</p><div className="reason-grid">
          <button type="button" onClick={() => setReplaceReason('occupied')}>Equipo ocupado</button>
          <button type="button" onClick={() => setReplaceReason('variation')}>Otra variante</button>
          <button type="button" onClick={() => setReplaceReason('easier')}>Muy difícil</button>
          <button type="button" onClick={() => setReplaceReason('harder')}>Muy fácil</button>
        </div></> : <><button type="button" className="reason-back" onClick={() => setReplaceReason(null)}>← Cambiar motivo</button>
          <div className="replacement-list">{replacementOptions.length ? replacementOptions.map(option =>
            <button type="button" key={option.exercise.id} className="replacement-option" onClick={() => chooseReplacement(option.exercise)}>
              <strong>{option.exercise.nameEs}</strong>
              <span>{option.exercise.equipment.map(eq => equipmentNames[eq] ?? eq).join(' + ')}</span>
              <small>{option.note}</small>
            </button>
          ) : <div className="no-replacement"><strong>No hay alternativa validada para este motivo.</strong><p>Prueba otro motivo.</p></div>}</div>
        </>}
      </div>
    </div>}
  </main>;
}
