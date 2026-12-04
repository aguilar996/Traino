import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import type { Exercise } from '../types/workout';
import { ExerciseVisual } from './ExerciseVisual'; import { getHoistSetup } from '../data/hoistSetup';
import { findReplacements, type ReplacementReason } from '../coach/replacementEngine';
import type { CatalogExercise } from '../types/catalog';
import { completeWorkout, getLastSets, recordSet, startWorkout } from '../storage/history';
import { getProgressionAdvice } from '../coach/progressionEngine'; import { formatLoad, stepAvailableLoad } from '../coach/loadEngine'; import { plyoBoxHeightsIn } from '../data/equipment';

interface Props { exercises: Exercise[]; onExit: () => void; workoutName?: string; }
type Phase = 'ready' | 'work' | 'rest' | 'confirm' | 'done';

const fmt = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const equipmentNames: Record<string,string> = { dumbbells:'Mancuernas', bench:'Banco ajustable', bodyweight:'Peso corporal', treadmill:'Precor Treadmill', elliptical:'Precor EFX Elliptical', hoist:'HOIST V4' };

export function WorkoutPlayer({ exercises, onExit, workoutName = 'Full Body Foundation' }: Props) {
  const [sessionExercises, setSessionExercises] = useState(exercises);
  const [index, setIndex] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [phase, setPhase] = useState<Phase>('ready');
  const [paused, setPaused] = useState(true);
  const [reps, setReps] = useState(10);
  const [weightValue, setWeightValue] = useState(20);
  const [weightUnit, setWeightUnit] = useState<'lb' | 'kg'>('lb');
  const [boxHeightIn, setBoxHeightIn] = useState(16); const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceReason, setReplaceReason] = useState<ReplacementReason | null>(null);
  const ex = sessionExercises[index];  const hoistSetup = ex?.equipment.includes('hoist')   ? getHoistSetup(ex.id)   : null;
  const [seconds, setSeconds] = useState(ex?.workSeconds ?? 0);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const workoutId = useRef<string | null>(null);

  const descriptor = useMemo(() => ex?.mode === 'reps' ? `${ex.reps} repeticiones` : fmt(ex?.workSeconds ?? 0), [ex]);
  const lastSets = useMemo(() => getLastSets(ex?.id ?? ''), [ex?.id]);
  const usesLoad = ex?.loadType === 'external' || ex?.loadType === 'machine';
  const progression = useMemo(() => usesLoad ? getProgressionAdvice(lastSets, ex) : null, [lastSets, usesLoad]);
  const replacementOptions = useMemo(() => {
    if (!ex || !replaceReason) return [];
    return findReplacements(ex.id, replaceReason);
  }, [ex, replaceReason]);

  useEffect(() => {
    const request = async () => { try { if ('wakeLock' in navigator) wakeLock.current = await navigator.wakeLock.request('screen'); } catch {} };
    request(); return () => { wakeLock.current?.release(); };
  }, []);

  useEffect(() => {
    if (!ex || paused || (phase !== 'work' && phase !== 'rest') || (ex.mode === 'reps' && phase === 'work')) return;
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
    const advice = getProgressionAdvice(getLastSets(ex.id), ex);
    const suggested = advice?.recommendedWeight ?? Number(ex.weightSuggestion?.match(/\d+(?:\.\d+)?/)?.[0] ?? 20);
    setWeightValue(suggested); setWeightUnit(ex.equipment.includes('hoist') ? 'kg' : 'lb');
  }, [index]);

  const ensureWorkout = () => { if (!workoutId.current) workoutId.current = startWorkout(workoutName); return workoutId.current; };
  const start = () => { ensureWorkout(); setPhase('work'); setPaused(false); setSeconds(ex.workSeconds ?? 0); };
  const goBack = () => {
    if (index === 0 && setNo === 1) {   setPaused(true);   onExit();   return; }
    if (phase === 'rest' || phase === 'confirm') { setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (setNo > 1) { setSetNo(s => s - 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (index > 0) { const previous = sessionExercises[index - 1]; setIndex(i => i - 1); setSetNo(previous.sets); setPhase('ready'); setPaused(true); setSeconds(previous.workSeconds ?? 0); }
  };
  const recordCurrentSet = () => {
    const id = ensureWorkout();
    recordSet(id, { exerciseId: ex.id, exerciseName: ex.nameEs, setNumber: setNo, reps: ex.mode === 'reps' ? reps : undefined, weightText: usesLoad ? `${weightValue} ${weightUnit}` : undefined, weightValue: usesLoad ? weightValue : undefined, weightUnit: usesLoad ? weightUnit : undefined, completedAt: new Date().toISOString() });
  };
  const beginRest = () => { if (ex.restSeconds <= 0) return prepareNext(); setPhase('rest'); setSeconds(ex.restSeconds); setPaused(false); };
  const confirmAndRest = () => { recordCurrentSet(); beginRest(); };
  const finishTimerEarly = () => { setSeconds(0); setPaused(true); setPhase('confirm'); };
  const prepareNext = () => {
    if (setNo < ex.sets) { setSetNo(s => s + 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); }
    else if (index < sessionExercises.length - 1) setIndex(i => i + 1); else setPhase('done');
  };
  const goForward = () => {
    if (phase === 'work' && ex.mode !== 'reps') { prepareNext(); return; }
    if (phase === 'confirm') { confirmAndRest(); return; }
    if (phase === 'rest') { prepareNext(); return; }
    if (setNo < ex.sets) { setSetNo(n => n + 1); setPhase('ready'); setPaused(true); setSeconds(ex.workSeconds ?? 0); return; }
    if (index < sessionExercises.length - 1) { setIndex(i => i + 1); return; }
    setPhase('done');
  };
  const catalogToWorkoutExercise = (item: CatalogExercise): Exercise => ({ id:item.id,loadType:item.loadType,nameEs:item.nameEs,nameEn:item.nameEn,mode:item.mode,equipment:item.equipment,sets:item.defaultSets,reps:item.repRange ? `${item.repRange[0]}–${item.repRange[1]}` : undefined,workSeconds:item.workSeconds,restSeconds:item.restSeconds,weightSuggestion:item.weightSuggestion,coaching:item.coaching,exerciseDbQuery:item.visualFile,alternatives:[] });
  const chooseReplacement = (catalogExercise: CatalogExercise) => {
    const replacement = catalogToWorkoutExercise(catalogExercise);  if (ex.mode === 'cardio' && catalogExercise.movement === 'cardio') {   replacement.workSeconds = ex.workSeconds;   replacement.sets = ex.sets;   replacement.restSeconds = ex.restSeconds;    const machines = {     treadmill: 'Precor Treadmill',     elliptical: 'Precor EFX Elliptical',     bike: 'Stationary Bike',     rower: 'Rowing Machine'   } as const;    const equipment = catalogExercise.equipment.find(     item => item in machines   ) as keyof typeof machines | undefined;    if (equipment) {     replacement.cardio = {       machine: machines[equipment],       program: 'MANUAL'     };   } }
    setSessionExercises(current => current.map((item, i) => i === index ? replacement : item));
    setPhase('ready'); setPaused(true); setSeconds(replacement.workSeconds ?? 0); setReps(parseInt(replacement.reps ?? '10', 10) || 10); setReplaceOpen(false); setReplaceReason(null);
  };
  const saveAndExit = () => { if (workoutId.current) completeWorkout(workoutId.current); onExit(); };

  if (!ex || phase === 'done') return <main className="player centered"><div><div className="success">✓</div><h1>Entrenamiento completado</h1><p>Excelente. La próxima sesión usará estos resultados para ajustar la carga.</p><button className="primary" onClick={saveAndExit}>Guardar y terminar</button></div></main>;

  return <main className="player">
    <header className="player-head"><button className="ghost" onClick={goBack}><ArrowLeft size={18}/> Volver</button><div className="workout-progress" aria-label={`Ejercicio ${index + 1} de ${sessionExercises.length}`}>{sessionExercises.map((item, i) => (<div className="progress-node-wrap" key={`${item.id}-${i}`}><span className={`progress-node ${i < index ? 'complete' : i === index ? 'current' : ''}`} />{i < sessionExercises.length - 1 && <span className={`progress-line ${i < index ? 'complete' : ''}`} />}</div>))}</div><button className="ghost" onClick={goForward}><span>Siguiente</span><SkipForward size={18}/></button></header>
    <section className="exercise-card">
      <div className="pill">{phase === 'rest' ? 'DESCANSO AUTOMÁTICO' : phase === 'ready' ? 'PREPÁRATE' : ex.mode.toUpperCase()}</div>
      <h1>{phase === 'rest' ? 'Recupera y prepárate' : ex.nameEs}</h1><p className="english">{phase === 'rest' ? `Siguiente: ${ex.nameEs}` : ex.nameEn}</p>
      <div className={`visual ${phase === 'rest' ? 'rest-visual' : ''}`}>{phase === 'rest' ? <div className="rest-focus"><small>DESCANSO</small><div className="rest-clock">{fmt(seconds)}</div><p>{setNo < ex.sets ? `Siguiente: ${ex.nameEs} · Serie ${setNo + 1}/${ex.sets}` : index < sessionExercises.length - 1 ? `Siguiente: ${sessionExercises[index + 1].nameEs}` : 'Último descanso'}</p></div> : <ExerciseVisual query={ex.exerciseDbQuery} fallback={ex.nameEs} mode={ex.mode} />}</div>
      {phase !== 'rest' && <div className="machine-settings"><strong>Equipo necesario</strong><span style={{gridColumn:'1/-1'}}><b>{ex.equipment.map(e => equipmentNames[e] ?? e).join(' + ')}</b></span>{usesLoad && <span>{progression?.recommendedWeight ? 'Peso recomendado hoy' : 'Peso recomendado'}<b>{progression?.recommendedWeight ? `${progression.recommendedWeight} ${progression.unit ?? weightUnit}${ex.loadType === 'external' ? ' por mano' : ''}` : ex.weightSuggestion ?? 'Carga externa'}</b></span>}<span className={!usesLoad ? 'full-span' : ''}>Objetivo<b>{descriptor}</b></span></div>}
      
      {phase === 'ready' && ex.equipment.includes('hoist') && (   <div className="machine-settings">     <strong>Preparación HOIST V4</strong>      {hoistSetup ? (       <>         <span className="full-span">           Estación           <b>{hoistSetup.station}</b>         </span>          <span className="full-span">           Accesorio           <b>{hoistSetup.accessory}</b>         </span>          <span className="full-span">           Posición y ajustes           <b>{hoistSetup.position}</b>         </span>          <span className="full-span">           Verificación           <b>{hoistSetup.verification}</b>         </span>       </>     ) : (       <span className="full-span">         Preparación         <b>           Configuración específica pendiente de validar.           Consulta las instrucciones de técnica del ejercicio.         </b>       </span>     )}   </div> )}   <div className="machine-settings">     <strong>Preparación HOIST V4</strong>      {hoistSetup ? (       <>         <span className="full-span">           Estación           <b>{hoistSetup.station}</b>         </span>          <span className="full-span">           Accesorio           <b>{hoistSetup.accessory}</b>         </span>          <span className="full-span">           Posición y ajustes           <b>{hoistSetup.position}</b>         </span>          <span className="full-span">           Verificación           <b>{hoistSetup.verification}</b>         </span>       </>     ) : (       <span className="full-span">         Preparación         <b>           Configuración específica pendiente de validar.           Consulta las instrucciones de técnica del ejercicio.         </b>       </span>     )}   </div> )}   <div className="machine-settings">     <strong>Preparación HOIST V4</strong>      {hoistSetup ? (       <>         <span className="full-span">           Estación           <b>{hoistSetup.station}</b>         </span>          <span className="full-span">           Accesorio           <b>{hoistSetup.accessory}</b>         </span>          <span className="full-span">           Posición y ajustes           <b>{hoistSetup.position}</b>         </span>          <span className="full-span">           Verificación           <b>{hoistSetup.verification}</b>         </span>       </>     ) : (       <span className="full-span">         Preparación         <b>           Configuración específica pendiente de validar.           Consulta las instrucciones de técnica del ejercicio.         </b>       </span>     )}   </div> )}   <div className="machine-settings">     <strong>Preparación HOIST V4</strong>      {hoistSetup ? (       <>         <span className="full-span">           Estación           <b>{hoistSetup.station}</b>         </span>          <span className="full-span">           Accesorio           <b>{hoistSetup.accessory}</b>         </span>          <span className="full-span">           Posición y ajustes           <b>{hoistSetup.position}</b>         </span>          <span className="full-span">           Verificación           <b>{hoistSetup.verification}</b>         </span>       </>     ) : (       <span className="full-span">         Preparación         <b>           Configuración específica pendiente de validar.           Consulta las instrucciones de técnica del ejercicio.         </b>       </span>     )}   </div> )}   <div className="machine-settings">     <strong>Preparación HOIST V4</strong>      <span className="full-span">       Ejercicio       <b>{ex.nameEs}</b>     </span>      <span className="full-span">       Antes de comenzar       <b>Prepara la estación y comprueba los ajustes.</b>     </span>      <span className="full-span">       Verificación       <b>         Comprueba que el accesorio esté bien sujeto,         ajusta tu posición y selecciona la carga.       </b>     </span>   </div> )}  {phase !== 'rest' && ex.mode === 'reps' && usesLoad && progression && (   <div className="progression-card"><small>ÚLTIMA SESIÓN</small>{lastSets[0]?.weightValue && <strong>{lastSets[0].weightValue} {lastSets[0].weightUnit ?? 'lb'} por mancuerna</strong>}<div className="last-sets">{lastSets.map(set => <div key={`${set.exerciseId}-${set.setNumber}`}><span>Serie {set.setNumber}</span><b>{set.reps ?? '—'} reps</b></div>)}</div><div className="today-goal"><small>HOY</small><strong>{progression.recommendedWeight ?? weightValue} {progression.unit ?? weightUnit} por mancuerna</strong><p>{progression.message}</p><p>Meta con esta carga: <b>12 / 12 / 12</b>.</p></div></div>)}
      {phase !== 'rest' && ex.mode === 'reps' && !usesLoad && lastSets.length > 0 && <div className="progression-card"><small>ÚLTIMA SESIÓN</small><div className="last-sets">{lastSets.map(set => <div key={`${set.exerciseId}-${set.setNumber}`}><span>Serie {set.setNumber}</span><b>{set.reps ?? '—'} reps</b></div>)}</div><div className="today-goal"><small>HOY</small><p>Intenta igualar o superar tus repeticiones con técnica sólida.</p></div></div>}
      {phase !== 'rest' && ex.mode === 'reps' && usesLoad && (   <div className="weight-panel">     <span>Peso usado</span>     <div className="weight-stepper">       <button onClick={() =>         setWeightValue(value => stepAvailableLoad(ex, value, -1)?.value ?? value)       }>−</button>        <strong>{formatLoad(ex, weightValue)}</strong>        <button onClick={() =>         setWeightValue(value => stepAvailableLoad(ex, value, 1)?.value ?? value)       }>+</button>     </div>   </div> )}  {phase !== 'rest' && ex.equipment.includes('plyobox') && (
  <div className="weight-panel">
    <span>Altura del cajón</span>

    <div className="box-height-options">
      {plyoBoxHeightsIn.map(height => (
        <button
          type="button"
          key={height}
          className={boxHeightIn === height ? 'active' : ''}
          onClick={() => setBoxHeightIn(height)}
        >
          {height}&quot;
        </button>
      ))}
    </div>

    <small>
      Empieza con 16&quot;. Sube altura solo cuando el movimiento sea estable;
      no aumentes altura y carga a la vez.
    </small>
  </div>
)}
      {phase !== 'rest' && (ex.mode !== 'reps' ? <div className="clock">{fmt(seconds)}</div> : <div className="rep-target">{descriptor}</div>)}
      <div className="set-progress" aria-label={`Serie ${setNo} de ${ex.sets}`}>{Array.from({ length: ex.sets }).map((_, i) => (<span key={i} className={`set-dot ${i < setNo ? 'filled' : ''}`} />))}</div>
      {ex.cardio && phase !== 'rest' && <div className="machine-settings"><strong>{ex.cardio.machine}</strong><span>Modo<b>{ex.cardio.program}</b></span>{ex.cardio.speedKph && <span>Velocidad<b>{ex.cardio.speedKph} km/h</b></span>}{ex.cardio.inclinePercent !== undefined && <span>Inclinación<b>{ex.cardio.inclinePercent}%</b></span>}{ex.cardio.resistance && <span>Resistencia<b>{ex.cardio.resistance}</b></span>}</div>}
      {phase === 'ready' && <button className="primary" onClick={start}><Play fill="currentColor"/> Comenzar</button>}
      {phase === 'confirm' && <div className="confirm"><h2>{ex.mode === 'reps' ? 'Confirma tus repeticiones' : 'Bloque completado'}</h2>{ex.mode === 'reps' && <div className="stepper"><button onClick={() => setReps(r => Math.max(0,r-1))}>−</button><strong>{reps}</strong><button onClick={() => setReps(r => r+1)}>+</button></div>}<button className="primary" onClick={confirmAndRest}>Confirmar y descansar</button></div>}
      {phase === 'work' && <div className="controls">{ex.mode !== 'reps' ? <><button className="round" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Reanudar timer' : 'Pausar timer'}>{paused ? <Play/> : <Pause/>}</button><button className="round fast-forward" onClick={finishTimerEarly} aria-label="Terminar timer ahora" title="Terminar timer"><FastForward/></button></> : <button className="primary" onClick={() => setPhase('confirm')}>Terminé la serie</button>}<button className="round small" onClick={() => setSeconds(ex.workSeconds ?? 0)} aria-label="Reiniciar timer"><RotateCcw/></button></div>}
      {phase === 'rest' && (   <div className="controls">     <button       className="round"       onClick={() => setPaused(p => !p)}       aria-label={paused ? 'Reanudar descanso' : 'Pausar descanso'}     >       {paused ? <Play /> : <Pause />}     </button>      <button       className="round fast-forward"       onClick={prepareNext}       aria-label="Saltar descanso"       title="Saltar descanso"     >       <SkipForward />     </button>      <button       className="round small"       onClick={() => setSeconds(ex.restSeconds)}       aria-label="Reiniciar descanso"     >       <RotateCcw />     </button>   </div> )}
      {phase !== 'rest' && <ul className="cues">{ex.coaching.map(c => <li key={c}>{c}</li>)}</ul>}{phase !== 'rest' && <button className="replace" onClick={() => { setReplaceOpen(true); setReplaceReason(null); }}>Reemplazar ejercicio</button>}
    </section>
    {replaceOpen && <div className="replace-overlay" role="dialog" aria-modal="true" aria-label="Reemplazar ejercicio"><div className="replace-sheet"><button className="replace-close" onClick={() => setReplaceOpen(false)} aria-label="Cerrar"><X/></button><h2>Reemplazar {ex.nameEs}</h2>{!replaceReason ? <><p>¿Por qué quieres cambiarlo?</p><div className="reason-grid"><button onClick={() => setReplaceReason('occupied')}>Equipo ocupado</button><button onClick={() => setReplaceReason('variation')}>Otra variante</button><button onClick={() => setReplaceReason('easier')}>Muy difícil</button><button onClick={() => setReplaceReason('harder')}>Muy fácil</button></div></> : <><button className="reason-back" onClick={() => setReplaceReason(null)}>← Cambiar motivo</button><div className="replacement-list">{replacementOptions.length ? replacementOptions.map(option => <button key={option.exercise.id} className="replacement-option" onClick={() => chooseReplacement(option.exercise)}><strong>{option.exercise.nameEs}</strong><span>{option.exercise.equipment.map(e => equipmentNames[e] ?? e).join(' + ')}</span><small>{option.note}</small></button>) : <div className="no-replacement"><strong>No hay una alternativa validada para este motivo todavía.</strong><p>Mantén el ejercicio actual o selecciona otro motivo.</p></div>}</div></>}</div></div>}
  </main>;
}
