import { saveWorkoutCheckpoint, clearWorkoutCheckpoint, type WorkoutCheckpoint, type CardioDraft } from '../coach/workoutRecovery';
import { calculateFinisherDuration } from '../coach/durationEngine';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FastForward, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import type { Exercise } from '../types/workout';
import type { CatalogExercise } from '../types/catalog';
import { ExerciseVisual } from './ExerciseVisual';
import { getHoistSetup } from '../data/hoistSetups';
import { findReplacements, type ReplacementReason } from '../coach/replacementEngine';
import { completeWorkout, getLastSets, getLastCardio, recordSet, recordCardio, startWorkout } from '../storage/history';
import { getProgressionAdvice } from '../coach/progressionEngine';
import { closestAvailableLoad, formatLoad, stepAvailableLoad } from '../coach/loadEngine';
import { getRecoveryAdvice } from '../coach/recoveryEngine';
import { getRecoveryEntries } from '../storage/recovery';
import { getAdaptivePlanDecision } from '../storage/adaptivePlan';
import { plyoBoxHeightsIn } from '../data/equipment';
import { unlockTrainoAudio, playTrainoAudioCue, stopTrainoVoice, testTrainoArcade } from '../audio/trainoAudio';
import { exerciseCatalog } from '../data/exercises';
import { Settings2 } from 'lucide-react';
import { getTrainoAudioSettings, saveTrainoAudioSettings, type TrainoAudioMode } from '../audio/trainoAudio';
import { LIVE_ADJUSTMENTS, adaptReps, adaptRest, type LiveEffort } from '../coach/liveAdaptation';

interface Props { exercises: Exercise[]; onExit: () => void; workoutName?: string; targetDuration: 30 | 45; recovery?: WorkoutCheckpoint | null; }
type Phase = 'ready' | 'work' | 'rest' | 'confirm' | 'done';
type ExerciseDraft = { weightValue: number; weightUnit: 'lb' | 'kg'; reps: number; boxHeightIn: number }; 
const fmt = (seconds: number) => { const safe = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 0)); return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`; };
const equipmentNames: Record<string, string> = {
  dumbbells: 'Mancuernas', bench: 'Banco ajustable', bodyweight: 'Peso corporal',
  treadmill: 'Caminadora Precor', elliptical: 'Elíptica Precor', hoist: 'HOIST V4',
  kettlebell: 'Kettlebell', medicineball: 'Balón medicinal', stabilityball: 'Balón de estabilidad',
  plyobox: 'Cajón pliométrico', powertower: 'Power Tower', bike: 'Bicicleta de spinning', rower: 'Remo Concept2'
};
const detailsStyle = { border: '1px solid rgba(127,127,127,.25)', borderRadius: 12, padding: '12px 14px', marginTop: 10 } as const;
const summaryStyle = { cursor: 'pointer', fontWeight: 650, padding: '3px 0' } as const;

export function WorkoutPlayer({ exercises, onExit, workoutName = 'Full Body Foundation', targetDuration, recovery = null }: Props) {
  const [sessionExercises, setSessionExercises] = useState(() => recovery?.exercises ?? exercises);
  const [index, setIndex] = useState(recovery?.index ?? 0);
  const [setNo, setSetNo] = useState(recovery?.setNo ?? 1);
  const [phase, setPhase] = useState<Phase>(recovery?.phase ?? 'ready');
  const [paused, setPaused] = useState(true);
  const [reps, setReps] = useState(() => recovery?.drafts[`${recovery.index}:${recovery.setNo}`]?.reps ?? 10);
  const [weightValue, setWeightValue] = useState(() => recovery?.drafts[`${recovery.index}:${recovery.setNo}`]?.weightValue ?? 20);
  const [weightUnit, setWeightUnit] = useState<'lb' | 'kg'>(() => recovery?.drafts[`${recovery.index}:${recovery.setNo}`]?.weightUnit ?? 'lb');
  const [boxHeightIn, setBoxHeightIn] = useState<number>(() => recovery?.drafts[`${recovery.index}:${recovery.setNo}`]?.boxHeightIn ?? 16);
  const [completed, setCompleted] = useState<Record<number, number[]>>(recovery?.completed ?? {});
  const [recentConfirmed, setRecentConfirmed] = useState<{ exerciseId: string; setNumber: number; reps?: number; weightValue?: number; weightUnit?: 'lb' | 'kg' } | null>(null);
  const [skipped, setSkipped] = useState<number[]>(recovery?.skipped ?? []);
  const [skipPrompt, setSkipPrompt] = useState(false);
  const deadline = useRef<number | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceReason, setReplaceReason] = useState<ReplacementReason | null>(null);
const ex = sessionExercises[index];

const [liveEffort, setLiveEffort] = useState<LiveEffort>(recovery?.liveEffort ?? 'normal');
const [pendingEffort, setPendingEffort] = useState<LiveEffort>(recovery?.liveEffort ?? 'normal');
  const [seconds, setSeconds] = useState(() => recovery ? (recovery.deadline && !recovery.paused ? Math.max(0, Math.ceil((recovery.deadline - Date.now()) / 1000)) : recovery.seconds) : ex?.workSeconds ?? 0);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const lastAudioTick = useRef<string>('');
  const lastAnnouncedIndex = useRef(index);
  const workoutId = useRef<string | null>(recovery?.workoutId ?? null);
 const startedAt = useRef<number | null>(recovery?.startedAt ?? null);
 const [finisherNotice, setFinisherNotice] = useState(false);
 const [isAdaptiveFinisher, setIsAdaptiveFinisher] = useState(false);
const descriptor = useMemo(() => {
  if (!ex) return '';

  if (ex.mode !== 'reps') {
    return fmt(ex.workSeconds ?? 0);
  }

  const values = ex.reps?.match(/\d+/g)?.map(Number) ?? [];

  const originalMin = values[0] ?? 10;
  const originalMax = values[1] ?? originalMin;

  const reduction = LIVE_ADJUSTMENTS[liveEffort].repReduction;

  const min = Math.max(1, originalMin - reduction);
  const max = Math.max(min, originalMax - reduction);

  const unilateral = exerciseCatalog.some(
    item => item.id === ex.id && item.unilateral
  );

  return `${min}–${max} repeticiones${unilateral ? ' por lado' : ''}`;
}, [ex, liveEffort]);
  const lastSets = useMemo(() => getLastSets(ex?.id ?? ''), [ex?.id]);
  const lastCardio = useMemo(() => getLastCardio(ex?.id ?? ''), [ex?.id]);
  const usesLoad = ex?.loadType === 'external' || ex?.loadType === 'machine';
  const progression = useMemo(() => ex && usesLoad ? getProgressionAdvice(lastSets, ex) : null, [ex, lastSets, usesLoad]);
  const hoistSetup = ex?.equipment.includes('hoist') ? getHoistSetup(ex.id) : null;
  const catalogExercise = exerciseCatalog.find(item => item.id === ex?.id);
const isUnilateral = catalogExercise?.unilateral === true;
const [miniSettingsOpen, setMiniSettingsOpen] = useState(false);

  const liveRule = LIVE_ADJUSTMENTS[liveEffort];
const liveRestSeconds = ex ? adaptRest(ex.restSeconds, liveEffort) : 0;
const [audioMode, setAudioMode] = useState<TrainoAudioMode>(() => getTrainoAudioSettings().mode);
  const [audioTestStatus, setAudioTestStatus] = useState('');
  const [cardioDrafts, setCardioDrafts] = useState<Record<string, CardioDraft>>(recovery?.cardioDrafts ?? {});
  const cardioKey = `${index}:${setNo}`;
  const currentCardio = cardioDrafts[cardioKey] ?? {};
  const cardioIsTreadmill = ex?.equipment.includes('treadmill') ?? false;
  const cardioIsElliptical = ex?.equipment.includes('elliptical') ?? false;
  const cardioValue = (field: keyof CardioDraft, fallback: number) => currentCardio[field] ?? fallback;
  const changeCardio = (field: keyof CardioDraft, delta: number, min: number, max: number, fallback: number) => {
    setCardioDrafts(previous => {
      const existing = previous[cardioKey] ?? {};
      const next = Math.max(min, Math.min(max, Math.round(((existing[field] ?? fallback) + delta) * 10) / 10));
      return { ...previous, [cardioKey]: { ...existing, [field]: next } };
    });
  };
  const cardioBlockSeconds = useRef<number>(recovery?.cardioBlockSeconds ?? 0);
  const cardioActualSeconds = useRef<number | null>(null);
  const cardioWasStarted = useRef<boolean>(recovery?.phase === 'work');

const baseLoad = useRef<Record<number, number>>({});
  const baseReps = useRef<Record<number, number>>({});
  const drafts = useRef<Record<string, ExerciseDraft>>(recovery?.drafts ?? {});
  const latestDraft = useRef<Record<number, ExerciseDraft>>({});
  const currentPosition = useRef({ index: recovery?.index ?? 0, setNo: recovery?.setNo ?? 1 });
  const currentValues = useRef<ExerciseDraft>({ weightValue: 20, weightUnit: 'lb', reps: 10, boxHeightIn: 16 });
  const lastAppliedEffort = useRef<LiveEffort>(recovery?.liveEffort ?? 'normal');
  currentValues.current = { weightValue, weightUnit, reps, boxHeightIn };
  const draftKey = (i: number, n: number) => `${i}:${n}`;
  const rememberDraft = () => {
    const { index: i, setNo: n } = currentPosition.current;
    drafts.current[draftKey(i, n)] = { ...currentValues.current };
    latestDraft.current[i] = { ...currentValues.current };
  };
  const goToExercise = (i: number) => { rememberDraft(); currentPosition.current = { index: i, setNo: 1 }; setIndex(i); };
  const goToSet = (n: number) => { rememberDraft(); currentPosition.current = { index, setNo: n }; setSetNo(n); };

const dumbbellCount =
  ex?.id === 'db-row' ? 1 :
  ex?.id === 'bulgarian-split-squat' ? 2 :
  ex?.id === 'db-reverse-lunge' ? 2 :
  ex?.id === 'box-step-up' ? 2 :
  ex?.id === 'db-standing-calf-raise' ? 2 :
  ex?.id === 'kb-shoulder-press' ? 0 :
  null;

const loadInstruction =
  dumbbellCount === 1 ? 'Una mancuerna' :
  dumbbellCount === 2 ? 'Una mancuerna en cada mano' :
  null;

  const replacementOptions = useMemo(() => ex && replaceReason ? findReplacements(ex.id, replaceReason) : [], [ex, replaceReason]);

  useEffect(() => {
    const request = async () => { try { if ('wakeLock' in navigator) wakeLock.current = await navigator.wakeLock.request('screen'); } catch { /* optional */ } };
    void request();
    return () => { void wakeLock.current?.release(); };
  }, []);

  // Wall-clock countdown: iOS may suspend JavaScript while another app is open.
  useEffect(() => {
    if (paused || (phase !== 'work' && phase !== 'rest') || (phase === 'work' && ex?.mode === 'reps')) return;
    const tick = () => {
      if (deadline.current === null) return;
      setSeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); };
  }, [paused, phase, ex?.id]);
  useEffect(() => {
    if (phase !== 'work' && phase !== 'rest') {
      lastAudioTick.current = '';
      return;
    }
    if (paused || document.hidden || seconds < 1 || seconds > 3) return;
    const key = `${phase}-${index}-${setNo}-${seconds}`;
    if (lastAudioTick.current === key) return;
    lastAudioTick.current = key;
    playTrainoAudioCue(`countdown-${seconds}` as 'countdown-1' | 'countdown-2' | 'countdown-3');
  }, [seconds, phase, paused, index, setNo]);
  useEffect(() => {
    if (lastAppliedEffort.current === liveEffort || !ex) return;
    lastAppliedEffort.current = liveEffort;
    // Explicit Apply is the only operation that overrides a manual draft.
    const baseline = baseLoad.current[index];
    if (baseline !== undefined && (ex.loadType === 'external' || ex.loadType === 'machine')) {
      const available = closestAvailableLoad(ex, baseline * LIVE_ADJUSTMENTS[liveEffort].loadFactor);
      setWeightValue(available?.value ?? baseline);
    }
    const original = baseReps.current[index] ?? (parseInt(ex.reps ?? '10', 10) || 10);
    setReps(adaptReps(original, liveEffort));
    const key = draftKey(index, setNo);
    delete drafts.current[key];
    delete latestDraft.current[index];
  }, [liveEffort]);
  // Announce each new exercise, including strength exercises without a Start button.
  useEffect(() => {
    if (lastAnnouncedIndex.current === index) return;
    lastAnnouncedIndex.current = index;
    if (ex) playTrainoAudioCue('exercise-name', ex.nameEs);
  }, [index, ex?.id]);
  const setCountdown = (value: number, running: boolean) => {
    setSeconds(value);
    deadline.current = running ? Date.now() + value * 1000 : null;
    setPaused(!running);
  };
  const toggleTimer = () => {
    if (paused) setCountdown(seconds, true);
    else { setSeconds(deadline.current === null ? seconds : Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))); deadline.current = null; setPaused(true); }
  };
  const resetTimer = (value: number) => { if (phase === 'work' && ex?.mode === 'cardio') { cardioBlockSeconds.current = value; cardioActualSeconds.current = null; } setCountdown(value, !paused); };
  const scrollTop = () => window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  const countDone = (i: number) => completed[i]?.length ?? 0;
  const outstanding = () => sessionExercises.map((item, i) => ({ item, i, remaining: Math.max(0, item.sets - countDone(i)) })).filter(x => x.remaining > 0 && !skipped.includes(x.i));
  // Busca el siguiente ejercicio con series pendientes; no vuelve a los ya completados.
  const nextPendingIndex = (from: number): number | null => {
    for (let offset = 1; offset <= sessionExercises.length; offset++) {
      const candidate = (from + offset) % sessionExercises.length;
      if (candidate === from) continue;
      if (!skipped.includes(candidate) && countDone(candidate) < sessionExercises[candidate].sets) return candidate;
    }
    return null;
  };
  // During rest, preview the same exercise's next set, or the next pending exercise.
  const restNextIndex = phase === 'rest' ? (setNo < (ex?.sets ?? 0) ? index : nextPendingIndex(index)) : null;
  const restNext = restNextIndex === null ? null : sessionExercises[restNextIndex];
  const restSameExercise = restNextIndex === index;
  const restLastSets = getLastSets(restNext?.id ?? '');
  const restAdvice = restNext && (restNext.loadType === 'external' || restNext.loadType === 'machine')
    ? getProgressionAdvice(restLastSets, restNext) : null;
  const restUnit: 'lb' | 'kg' = restNext?.equipment.includes('hoist') ? 'kg' : 'lb';
  const restDraft = restNextIndex === null ? undefined : drafts.current[draftKey(restNextIndex, restSameExercise ? setNo + 1 : 1)]
    ?? (restSameExercise ? currentValues.current : latestDraft.current[restNextIndex]);
  const restSuggestedLoad = restNext && (restNext.loadType === 'external' || restNext.loadType === 'machine')
    ? restDraft?.weightValue ?? (restSameExercise ? weightValue : (restAdvice?.recommendedWeight ??
      Number(restNext.weightSuggestion?.match(/\d+(?:\.\d+)?/)?.[0] ?? 20))) : null;
  const restPreviousSet = recentConfirmed?.exerciseId === ex?.id ? recentConfirmed : null;
  const restReps = restNext?.mode === 'reps' ? (() => {
    const values = restNext.reps?.match(/\d+/g)?.map(Number) ?? [];
    const reduction = LIVE_ADJUSTMENTS[liveEffort].repReduction;
    const low = Math.max(1, (values[0] ?? 10) - reduction);
    const high = Math.max(low, (values[1] ?? values[0] ?? 10) - reduction);
    return `${low}${high > low ? `–${high}` : ''}${exerciseCatalog.some(item => item.id === restNext.id && item.unilateral) ? ' por lado' : ''}`;
  })() : null;
  const restHoistSetup = restNext?.equipment.includes('hoist') ? getHoistSetup(restNext.id) : null;
const advanceToPending = () => {
  const next = nextPendingIndex(index);

  deadline.current = null;
  setPaused(true);

  if (next === null) {
    setPhase('done');
    scrollTop();
    return;
  }

  setPhase('ready');
  goToExercise(next);
  scrollTop();
};
 const prepareNext = () => {
  if (!ex) return;

  const wasResting = phase === 'rest';

  deadline.current = null;
  setPaused(true);
  setPhase('ready');

 if (wasResting) {
  if (setNo < ex.sets) {
    playTrainoAudioCue(
      'series-next',
      `${ex.nameEs}. Serie ${setNo + 1} de ${ex.sets}`
    );
  } else {
    playTrainoAudioCue('rest-complete');
  }
}

  if (setNo < ex.sets) {
    goToSet(setNo + 1);
    setCountdown(ex.workSeconds ?? 0, false);
    scrollTop();
    return;
  }

  advanceToPending();
};

  useEffect(() => {
    if (seconds !== 0 || paused || !ex) return;
    if (phase === 'work') { deadline.current = null; setPhase('confirm'); setPaused(true); scrollTop(); }
    if (phase === 'rest') {
  deadline.current = null;
  setPaused(true);
  prepareNext();
}
  }, [seconds, paused, phase, ex]);

  useEffect(() => {
    if (ex?.mode === 'cardio' && !recovery) cardioWasStarted.current = false;
  }, [index, sessionExercises]);
  const skipFirstInitialization = useRef(Boolean(recovery));
  useEffect(() => {
    if (skipFirstInitialization.current) { skipFirstInitialization.current = false; return; }
    if (!ex) return;
    const nextSet = Math.min(ex.sets, (completed[index]?.length ?? 0) + 1);
    currentPosition.current = { index, setNo: nextSet };
    setSetNo(nextSet); setPhase('ready');
 const isFinisher = ex.id.endsWith('-finisher');
 const finisherDecision = isFinisher && startedAt.current !== null
   ? calculateFinisherDuration(targetDuration, (Date.now() - startedAt.current) / 1000)
   : null;
 setIsAdaptiveFinisher(Boolean(finisherDecision));
 setFinisherNotice(Boolean(finisherDecision && finisherDecision.seconds < 60));
 setCountdown(finisherDecision ? finisherDecision.seconds : ex.workSeconds ?? 0, false); scrollTop();
    // Draft values are restored below; do not reset reps here.
    const advice = getProgressionAdvice(getLastSets(ex.id), ex);
    const suggested = advice?.recommendedWeight ?? Number(ex.weightSuggestion?.match(/\d+(?:\.\d+)?/)?.[0] ?? 20);
    const decision = getAdaptivePlanDecision();
    const recovery = getRecoveryAdvice(getRecoveryEntries());
    let adjusted = suggested;
    if (decision?.decision === 'accepted' && recovery.loadFactor < 1 && (ex.loadType === 'external' || ex.loadType === 'machine')) {
      adjusted = closestAvailableLoad(ex, suggested * recovery.loadFactor)?.value ?? suggested;
    }
  const originalReps = parseInt(ex.reps ?? '10', 10) || 10;

  if (baseLoad.current[index] === undefined) baseLoad.current[index] = adjusted;
  if (baseReps.current[index] === undefined) baseReps.current[index] = originalReps;
  const unit: 'lb' | 'kg' = ex.equipment.includes('hoist') ? 'kg' : 'lb';
  const previous = drafts.current[draftKey(index, nextSet)] ?? latestDraft.current[index];
  const baseline = baseLoad.current[index];
  const adapted = closestAvailableLoad(ex, baseline * LIVE_ADJUSTMENTS[liveEffort].loadFactor);
  const initial: ExerciseDraft = previous ?? {
    weightValue: adapted?.value ?? baseline,
    weightUnit: unit,
    reps: adaptReps(baseReps.current[index], liveEffort),
    boxHeightIn: 16
  };
  setWeightValue(initial.weightValue);
  setWeightUnit(initial.weightUnit);
  setReps(initial.reps);
  setBoxHeightIn(initial.boxHeightIn);
    setReplaceOpen(false); setReplaceReason(null);
  }, [index, sessionExercises]);

  useEffect(() => {
    if (!ex) return;
    const saved = drafts.current[draftKey(index, setNo)] ?? latestDraft.current[index];
    if (saved) {
      setWeightValue(saved.weightValue); setWeightUnit(saved.weightUnit);
      setReps(saved.reps); setBoxHeightIn(saved.boxHeightIn);
    }
    currentPosition.current = { index, setNo };
  }, [setNo]);
  const checkpointSnapshot = useRef<(() => void) | null>(null);
  checkpointSnapshot.current = () => {
    if (!workoutId.current) return;
    const snapshotDrafts = { ...drafts.current, [draftKey(index, setNo)]: { weightValue, weightUnit, reps, boxHeightIn } };
    saveWorkoutCheckpoint({
      workoutId: workoutId.current, workoutName: recovery?.workoutName ?? workoutName,
      targetDuration: recovery?.targetDuration ?? targetDuration,
      exercises: sessionExercises, index, setNo, completed, skipped,
      drafts: snapshotDrafts, cardioDrafts, cardioBlockSeconds: cardioBlockSeconds.current, liveEffort,
      phase: phase === 'done' ? 'ready' : phase,
      seconds, deadline: deadline.current, paused, startedAt: startedAt.current
    });
  };
  useEffect(() => {
    const save = () => checkpointSnapshot.current?.();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => { window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', save); };
  }, []);
  useEffect(() => { checkpointSnapshot.current?.(); }, [index, setNo, phase, seconds, paused, reps, weightValue, weightUnit, boxHeightIn, completed, skipped, sessionExercises, liveEffort, cardioDrafts]);
  const ensureWorkout = () => { if (!workoutId.current) { workoutId.current = startWorkout(workoutName); startedAt.current = Date.now(); } return workoutId.current; };
  const start = () => { ensureWorkout(); if (ex.mode === 'cardio') { cardioBlockSeconds.current = seconds; cardioActualSeconds.current = null; cardioWasStarted.current = true; } checkpointSnapshot.current?.(); if (seconds <= 0) { setPhase('confirm'); return; } void unlockTrainoAudio().then(() => playTrainoAudioCue('work-start', ex.nameEs)); setPhase('work'); setCountdown(seconds, true); scrollTop(); };
  const goBack = () => {
    if (index === 0 && setNo === 1) { setPaused(true); onExit(); return; }
    if (phase === 'rest' || phase === 'confirm') { setPhase('ready'); setCountdown(ex.workSeconds ?? 0, false); scrollTop(); return; }
    if (setNo > 1) { goToSet(setNo - 1); setPhase('ready'); setCountdown(ex.workSeconds ?? 0, false); scrollTop(); return; }
    if (index > 0) { const previous = sessionExercises[index - 1]; goToExercise(index - 1); currentPosition.current = { index: index - 1, setNo: previous.sets }; setSetNo(previous.sets); setPhase('ready'); setCountdown(previous.workSeconds ?? 0, false); scrollTop(); }
  };
  const recordCurrentSet = () => {
    rememberDraft();
    const result = {
      exerciseId: ex.id, exerciseName: ex.nameEs, setNumber: setNo,
      reps: ex.mode === 'reps' ? reps : undefined,
      weightText: usesLoad ? `${weightValue} ${weightUnit}` : undefined,
      weightValue: usesLoad ? weightValue : undefined,
      weightUnit: usesLoad ? weightUnit : undefined,
      completedAt: new Date().toISOString()
    };
    if (ex.mode === 'cardio' && (cardioIsTreadmill || cardioIsElliptical)) {
      const durationSeconds = cardioWasStarted.current
        ? Math.max(0, Math.round(cardioActualSeconds.current ?? (cardioBlockSeconds.current - seconds)))
        : 0;
      const cardio = cardioIsTreadmill ? {
        durationSeconds,
        speedKph: cardioValue('speedKph', ex.cardio?.speedKph ?? 5),
        inclinePercent: cardioValue('inclinePercent', ex.cardio?.inclinePercent ?? 0)
      } : {
        durationSeconds,
        crossRamp: cardioValue('crossRamp', ex.cardio?.crossRamp ?? 10),
        resistance: cardioValue('resistance', ex.cardio?.resistance ?? 6)
      };
      recordCardio(ensureWorkout(), { ...result, cardio });
      cardioWasStarted.current = false;
      cardioActualSeconds.current = null;
    } else {
      recordSet(ensureWorkout(), result);
    }
      setRecentConfirmed({ exerciseId: ex.id, setNumber: setNo, reps: ex.mode === 'reps' ? reps : undefined, weightValue: usesLoad ? weightValue : undefined, weightUnit: usesLoad ? weightUnit : undefined });
    latestDraft.current[index] = { ...currentValues.current };
    setCompleted(current => ({ ...current, [index]: [...new Set([...(current[index] ?? []), setNo])] }));
    setSkipped(current => current.filter(i => i !== index));
  };
  const beginRest = () => {
    if (liveRestSeconds <= 0) { prepareNext(); return; }
    setPhase('rest'); setCountdown(liveRestSeconds, true); playTrainoAudioCue('rest-start'); scrollTop();
  };
  const confirmAndRest = () => { recordCurrentSet(); if (ex.restSeconds <= 0) playTrainoAudioCue('series-complete'); beginRest(); };
  const finishTimerEarly = () => { if (ex.mode === 'cardio') cardioActualSeconds.current = Math.max(0, cardioBlockSeconds.current - seconds); setCountdown(0, false); setPhase('confirm'); scrollTop(); };
  const goForward = () => {
    if (phase === 'rest') { deadline.current = null; prepareNext(); return; }
    if (phase === 'confirm' || countDone(index) < ex.sets) { setSkipPrompt(true); return; }
    advanceToPending();
  };
  const skipCurrent = () => {
    setSkipped(current => [...new Set([...current, index])]);
    setSkipPrompt(false);
    deadline.current = null;
    advanceToPending();
  };
  const revisit = (i: number) => {
    setSkipped(current => current.filter(x => x !== i));
    goToExercise(i); setPhase('ready');
    setSetNo(Math.min(sessionExercises[i].sets, countDone(i) + 1));
    scrollTop();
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
    rememberDraft();
  delete latestDraft.current[index];
  Object.keys(drafts.current).filter(k => k.startsWith(`${index}:`)).forEach(k => delete drafts.current[k]);
  delete baseLoad.current[index]; delete baseReps.current[index];
    setCardioDrafts(current => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${index}:`))));
  setSessionExercises(current => current.map((old, i) => i === index ? replacement : old));
    setPhase('ready'); setCountdown(replacement.workSeconds ?? 0, false);
    setReps(parseInt(replacement.reps ?? '10', 10) || 10);
    setReplaceOpen(false); setReplaceReason(null);
  };
    const saveAndExit = () => { stopTrainoVoice(); if (workoutId.current) completeWorkout(workoutId.current); clearWorkoutCheckpoint(); onExit(); };

  if (!ex || phase === 'done') return (
    <main className="player centered"><div style={{ width: '100%', maxWidth: 520 }}>
      <div className="success">✓</div><h1>Resumen del entrenamiento</h1>
      <p>Revisa lo realizado antes de guardar. Los ejercicios pendientes no se marcarán como completados.</p>
      <div className="traino-review-list">{sessionExercises.map((item, i) => <div key={`${item.id}-${i}`} className="traino-review-item">
        <div><strong>{item.nameEs}</strong><small>{countDone(i)}/{item.sets} series registradas {skipped.includes(i) ? '· Omitido' : ''}</small></div>
        {countDone(i) < item.sets && <button type="button" className="replace" onClick={() => revisit(i)}>Retomar</button>}
      </div>)}</div>
      {outstanding().length > 0 && <p role="status">Hay {outstanding().length} ejercicios con series pendientes. Puedes retomarlos o guardar lo realizado.</p>}
      <button type="button" className="primary" onClick={saveAndExit}>Guardar lo realizado y terminar</button>
    </div></main>
  );
  return <main className="player">
    <header className="player-head">
      <button type="button" className="ghost" onClick={goBack}><ArrowLeft size={18}/> Volver</button>
      <div className="workout-progress" aria-label={`Ejercicio ${index + 1} de ${sessionExercises.length}`}>
        {sessionExercises.map((item, i) => <div className="progress-node-wrap" key={`${item.id}-${i}`}>
          <span title={`${item.nameEs}: ${countDone(i)}/${item.sets} series${skipped.includes(i) ? ' · omitido' : ''}`} className={`progress-node ${countDone(i) >= item.sets ? 'complete' : skipped.includes(i) ? 'skipped' : countDone(i) > 0 ? 'partial' : ''} ${i === index ? 'current' : ''}`} />
          {i < sessionExercises.length - 1 && <span className={`progress-line ${countDone(i) >= item.sets ? 'complete' : ''}`} />}
        </div>)}
      </div>
      <button type="button" className="ghost" aria-label="Ajustes durante entrenamiento" onClick={() => { setAudioMode(getTrainoAudioSettings().mode); setPendingEffort(liveEffort); setAudioTestStatus(''); setMiniSettingsOpen(true); }}><Settings2 size={20}/></button>
      <button type="button" className="ghost" onClick={goForward}><span>Siguiente</span><SkipForward size={18}/></button>
    </header>

    <section className="exercise-card" style={{ paddingBottom: 20 }}>
      <div className="pill">{phase === 'rest' ? 'DESCANSO' : phase === 'ready' ? 'PREPÁRATE' : ex.mode.toUpperCase()}</div>
      <h1>{phase === 'rest' ? 'Recupera y prepárate' : ex.nameEs}</h1>
      {phase !== 'rest' && (   <a     className="english"     href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${ex.nameEn} exercise`)}`}     target="_blank"     rel="noopener noreferrer"     style={{       display: 'inline-block',       textDecoration: 'underline',       textUnderlineOffset: 4,       cursor: 'pointer'     }}     aria-label={`Buscar imágenes de ${ex.nameEn}`}   >     🔎 {ex.nameEn}   </a> )}
      <div style={{ fontSize: 13, opacity: .85, marginBottom: 8 }}>Ejercicio {index + 1}/{sessionExercises.length} · Serie {setNo}/{ex.sets}</div>

      {phase !== 'rest' && <div className="machine-settings" style={{ marginBottom: 10 }}>
        <strong>Equipo y objetivo</strong>
        <span className="full-span"><b>{ex.equipment.map(eq => equipmentNames[eq] ?? eq).join(' + ')}</b></span>
        <span className="full-span">Objetivo <b style={{ fontSize: 21 }}>{isAdaptiveFinisher ? fmt(seconds) : descriptor}</b></span>
      </div>}

      {phase !== 'rest' && finisherNotice && ex.id.endsWith('-finisher') && <div className="traino-cardio-brief">
 <strong>Objetivo de {targetDuration} min alcanzado.</strong>
 <span>El cardio final es opcional. Puedes finalizar este bloque sin añadir tiempo.</span>
 <button type="button" className="replace" onClick={() => { setPhase('confirm'); setCountdown(0, false); }}>Finalizar sin cardio adicional</button>
 </div>}
      {phase !== 'rest' && isUnilateral && (   <div className="traino-unilateral-brief">     <strong>↔ UNILATERAL</strong>     <span>Derecha → Izquierda → Registrar</span>     {loadInstruction && <small>{loadInstruction}</small>}   </div> )}
 {phase !== 'rest' && ex.cardio && <div className="traino-cardio-brief">
        <strong>{ex.cardio.machine} · {ex.cardio.program}</strong>
        {ex.cardio.speedKph != null && <span>Velocidad sugerida: {ex.cardio.speedKph} km/h</span>}
        {ex.cardio.inclinePercent != null && <span>Inclinación sugerida: {ex.cardio.inclinePercent}%</span>}
   {ex.cardio.crossRamp != null && <span>CrossRamp sugerido: {ex.cardio.crossRamp}</span>}
        {ex.cardio.resistance != null && <span>Resistencia sugerida: {ex.cardio.resistance}</span>}
      </div>}
      {phase !== 'rest' && ex.mode === 'cardio' && (cardioIsTreadmill || cardioIsElliptical) && (
        <div className="weight-panel" style={{ marginBottom: 12 }}>
          <strong>Configuración real de la máquina</strong>
          <small>Ajusta los valores que utilizas; se guardarán al confirmar el bloque.</small>
          {(cardioIsTreadmill ? [
            { field: 'speedKph' as const, label: 'Velocidad', unit: 'km/h', step: .1, min: 0, max: 30, fallback: ex.cardio?.speedKph ?? 5 },
            { field: 'inclinePercent' as const, label: 'Inclinación', unit: '%', step: 1, min: 0, max: 30, fallback: ex.cardio?.inclinePercent ?? 0 }
          ] : [
            { field: 'crossRamp' as const, label: 'CrossRamp', unit: '', step: 1, min: 1, max: 20, fallback: ex.cardio?.crossRamp ?? 10 },
            { field: 'resistance' as const, label: 'Resistencia', unit: '', step: 1, min: 1, max: 20, fallback: ex.cardio?.resistance ?? 6 }
          ]).map(control => (
            <div key={control.field} style={{ marginTop: 10 }}>
              <span>{control.label}</span>
              <div className="weight-stepper">
                <button type="button" aria-label={`Reducir ${control.label}`} onClick={() => changeCardio(control.field, -control.step, control.min, control.max, control.fallback)}>−</button>
                <strong>{cardioValue(control.field, control.fallback)} {control.unit}</strong>
                <button type="button" aria-label={`Aumentar ${control.label}`} onClick={() => changeCardio(control.field, control.step, control.min, control.max, control.fallback)}>+</button>
              </div>
            </div>
          ))}
        </div>
      )}
              {phase === 'rest' ? <div className="rest-focus" style={{ padding: '12px 0' }}>
          <small>DESCANSO</small><div className="rest-clock">{fmt(seconds)}</div>
          {restPreviousSet && <div className="progression-card" style={{ marginTop: 12, textAlign: 'left' }}>
            <small style={{ fontSize: 14 }}>✅ SERIE COMPLETADA</small>
            <strong style={{ display: "block", fontSize: 17, marginTop: 5 }}>Serie {restPreviousSet.setNumber}: {restPreviousSet.reps != null ? `${restPreviousSet.reps} reps` : 'Completada'}{restPreviousSet.weightValue != null ? ` · ${restPreviousSet.weightValue} ${restPreviousSet.weightUnit ?? 'lb'}` : ''}</strong>
          </div>}
          {restNext ? <div className="progression-card" style={{ marginTop: 12, textAlign: 'left' }}>
            <small style={{ fontSize: 16, fontWeight: 750, color: '#78e6b2' }}>{restSameExercise ? 'PRÓXIMA SERIE' : 'PRÓXIMO EJERCICIO'} {restSameExercise ? setNo + 1 : 1}/{restNext.sets}</small>
            <h2 style={{ margin: '8px 0', fontSize: 'clamp(21px, 5vw, 25px)', lineHeight: 1.18 }}>{restNext.nameEs}</h2>
            <a href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${restNext.nameEn} exercise`)}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', color: '#a9cbe0', fontSize: 17, textDecoration: 'underline', textUnderlineOffset: 4, marginBottom: 12 }}>🔎 {restNext.nameEn}</a>
            {restSuggestedLoad != null && <p style={{ margin: '8px 0', fontSize: 'clamp(14px, 3.6vw, 18px)', whiteSpace: 'nowrap' }}><strong>Peso para preparar:</strong> {restSuggestedLoad} {restDraft?.weightUnit ?? (restSameExercise ? weightUnit : restAdvice?.unit ?? restUnit)}</p>}
            {restReps && <p style={{ margin: '8px 0', fontSize: 'clamp(14px, 3.6vw, 18px)', whiteSpace: 'nowrap' }}><strong>Repeticiones objetivo:</strong> {restReps}</p>}
            {restNext.mode === 'cardio' && restNext.cardio && <p style={{ margin: '8px 0' }}>Configuración sugerida: {restNext.cardio.speedKph != null ? `${restNext.cardio.speedKph} km/h` : ''}{restNext.cardio.inclinePercent != null ? ` · ${restNext.cardio.inclinePercent}%` : ''}{restNext.cardio.crossRamp != null ? `CrossRamp ${restNext.cardio.crossRamp}` : ''}{restNext.cardio.resistance != null ? ` · Resistencia ${restNext.cardio.resistance}` : ''}</p>}
            {restNext.mode !== 'cardio' && <details key={`rest-visual-${restNext.id}`} style={detailsStyle}>
              <summary style={summaryStyle}>▶ Ver demostración del {restSameExercise ? 'ejercicio' : 'siguiente ejercicio'}</summary>
              <div style={{ marginTop: 10 }}><ExerciseVisual query={restNext.exerciseDbQuery} fallback={restNext.nameEs} mode={restNext.mode}/></div>
            </details>}
            {restHoistSetup && <details style={detailsStyle}>
              <summary style={summaryStyle}>Preparar HOIST V4</summary>
              <p>Accesorio: <strong>{restHoistSetup.attachment}</strong></p>
              <ol>{restHoistSetup.preparation.map((step, i) => <li key={i}>{step}</li>)}</ol>
            </details>}
            {restLastSets.length > 0 && <details style={detailsStyle}>
              <summary style={summaryStyle}>Última sesión registrada</summary>
              <div className="last-sets">{restLastSets.map(set => <div key={`${set.exerciseId}-${set.setNumber}`}>
                <span>Serie {set.setNumber}</span><b>{set.reps ?? '—'} reps{set.weightValue != null ? ` · ${set.weightValue} ${set.weightUnit ?? 'lb'}` : ''}</b>
              </div>)}</div>
              {restAdvice && <p>{restAdvice.message}</p>}
            </details>}
          </div> : <p>Último descanso · Después verás el resumen del entrenamiento.</p>}
        </div> : <>
        {ex.mode === 'reps' && usesLoad && <div className="weight-panel" style={{ marginBottom: 10 }}>
          <span style={{ fontSize: 16 }}>{progression?.recommendedWeight != null ? `Carga inicial sugerida: ${progression.recommendedWeight} ${progression.unit ?? weightUnit}` : `Carga inicial sugerida: ${ex.weightSuggestion ?? formatLoad(ex, weightValue)}`} · Peso usado</span>
          <div className="weight-stepper">
            <button type="button" style={{ width: 54, height: 54, minWidth: 54, fontSize: 27 }} aria-label="Reducir peso" onClick={() => setWeightValue(v => stepAvailableLoad(ex, v, -1)?.value ?? v)}>−</button>
            <strong style={{ fontSize: 30 }}>{formatLoad(ex, weightValue)}</strong>
            <button type="button" style={{ width: 54, height: 54, minWidth: 54, fontSize: 27 }} aria-label="Aumentar peso" onClick={() => setWeightValue(v => stepAvailableLoad(ex, v, 1)?.value ?? v)}>+</button>
          </div>
        </div>}
        {ex.equipment.includes('plyobox') && <div className="weight-panel" style={{ marginBottom: 10 }}>
          <span>Altura del cajón</span>
          <div className="box-height-options">{plyoBoxHeightsIn.map(height =>
            <button type="button" key={height} className={boxHeightIn === height ? 'active' : ''} onClick={() => setBoxHeightIn(height)}>{height}&quot;</button>
          )}</div>
        </div>}
        {ex.mode !== 'reps' ? <div className="clock" style={{ margin: '10px 0' }}>{fmt(seconds)}</div>
        : null}
        <div className="set-progress" aria-label={`Serie ${setNo} de ${ex.sets}`}>
          {Array.from({ length: ex.sets }).map((_, i) => <span key={i} className={`set-dot ${i < setNo ? 'filled' : ''}`} />)}
        </div>
      </>}

      {phase !== 'rest' && <div style={{ marginTop: 14 }}>
      {ex.mode !== 'cardio' && (
  <details key={`visual-${ex.id}`} style={detailsStyle}>
    <summary style={summaryStyle}>▶ Demostración visual</summary>
    <div style={{ marginTop: 10 }}>
      <ExerciseVisual
        query={ex.exerciseDbQuery}
        fallback={ex.nameEs}
        mode={ex.mode}
      />
    </div>
  </details>
)}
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
            {ex.cardio.crossRamp !== undefined && (
  <span>
    CrossRamp <b>{ex.cardio.crossRamp}</b>
  </span>
)}
            {ex.cardio.resistance !== undefined && <span>Resistencia <b>{ex.cardio.resistance}</b></span>}
          </div>
        </details>}
        {ex.mode === 'cardio' && (cardioIsTreadmill || cardioIsElliptical) && <details key={`cardio-history-${ex.id}`} style={detailsStyle}>
          <summary style={{ ...summaryStyle, fontSize: 18 }}>Última sesión de cardio</summary>
          {lastCardio?.cardio ? <div className="progression-card" style={{ fontSize: 18, lineHeight: 1.55 }}>
            <div><strong>Duración:</strong> {fmt(lastCardio.cardio.durationSeconds)}</div>
            {cardioIsTreadmill ? <>
              <div><strong>Velocidad:</strong> {lastCardio.cardio.speedKph != null ? `${lastCardio.cardio.speedKph} km/h` : 'No registrada'}</div>
              <div><strong>Inclinación:</strong> {lastCardio.cardio.inclinePercent != null ? `${lastCardio.cardio.inclinePercent}%` : 'No registrada'}</div>
            </> : <>
              <div><strong>CrossRamp:</strong> {lastCardio.cardio.crossRamp ?? 'No registrado'}</div>
              <div><strong>Resistencia:</strong> {lastCardio.cardio.resistance ?? 'No registrada'}</div>
            </>}
          </div> : <p>Todavía no hay sesiones anteriores con parámetros registrados para esta máquina.</p>}
        </details>}
        {ex.mode !== 'cardio' && lastSets.length > 0 && <details key={`history-${ex.id}`} style={detailsStyle}>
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

    <div className="traino-action-bar">      <div className="traino-action-inner">
        {phase === 'ready' && ex.mode !== 'reps' && <button type="button" className="primary" onClick={start}><Play fill="currentColor"/> Comenzar</button>}
        {phase === 'ready' && ex.mode === 'reps' && <button type="button" className="primary" onClick={() => { setPhase('confirm'); scrollTop(); }}>{isUnilateral ? 'Registrar ambos lados' : 'Registrar serie'}</button>}
        {phase === 'confirm' && <div className="confirm"><h2>{ex.mode === 'reps' ? 'Confirma tus repeticiones' : 'Bloque completado'}</h2>
          {ex.mode === 'reps' && <div className="stepper">
            <button type="button" aria-label="Reducir repeticiones" onClick={() => setReps(r => Math.max(0, r - 1))}>−</button>
            <strong>{reps}</strong><button type="button" aria-label="Aumentar repeticiones" onClick={() => setReps(r => r + 1)}>+</button>
          </div>}
          <button type="button" className="primary" onClick={confirmAndRest}>Confirmar y descansar</button>
        </div>}
        {phase === 'work' && <div className="controls">
          {ex.mode !== 'reps' ? <>
            <button type="button" className="round" onClick={toggleTimer} aria-label={paused ? 'Reanudar timer' : 'Pausar timer'}>{paused ? <Play/> : <Pause/>}</button>
            <button type="button" className="round fast-forward" onClick={finishTimerEarly} aria-label="Terminar timer ahora"><FastForward/></button>
          </> : <button type="button" className="primary" onClick={() => { setPhase('confirm'); setPaused(true); }}>Terminé la serie</button>}
          {ex.mode !== 'reps' && <button type="button" className="round small" onClick={() => resetTimer(ex.workSeconds ?? 0)} aria-label="Reiniciar timer"><RotateCcw/></button>}
        </div>}
        {phase === 'rest' && <div className="controls">
          <button type="button" className="round" onClick={toggleTimer} aria-label={paused ? 'Reanudar descanso' : 'Pausar descanso'}>{paused ? <Play/> : <Pause/>}</button>
          <button type="button" className="round fast-forward" onClick={prepareNext} aria-label="Saltar descanso"><SkipForward/></button>
          <button type="button" className="round small" onClick={() => resetTimer(liveRestSeconds)} aria-label="Reiniciar descanso"><RotateCcw/></button>
        </div>}
      </div>

    </div>
{miniSettingsOpen && <div className="replace-overlay" role="dialog" aria-modal="true" aria-label="Ajustes de entrenamiento">
  <div className="replace-sheet" style={{ maxHeight: "min(82dvh, 680px)", overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", paddingBottom: 20 }}>
    <button type="button" className="replace-close" aria-label="Cerrar" onClick={() => setMiniSettingsOpen(false)}><X/></button>
    <h2>Ajustes durante el entrenamiento</h2>
    <p>Esfuerzo aplicado: <strong>{liveEffort === 'strong' ? 'Fuerte' : liveEffort === 'normal' ? 'Normal' : liveEffort === 'tired' ? 'Cansado' : 'Muy fatigado'}</strong>. Selecciona otro y pulsa Aplicar para cambiar las próximas series.</p>
    <div className="reason-grid">
      {([['strong','Fuerte'],['normal','Normal'],['tired','Cansado'],['exhausted','Muy fatigado']] as const).map(([value,label]) =>
        <button type="button" key={value} aria-pressed={pendingEffort === value} style={{ background: pendingEffort === value ? '#176b52' : undefined, color: pendingEffort === value ? '#fff' : undefined, border: pendingEffort === value ? '2px solid #7edfaf' : undefined, fontWeight: pendingEffort === value ? 800 : undefined }} onClick={() => setPendingEffort(value)}>{label}{liveEffort === value ? ' · Actual' : ''}</button>
      )}
    </div>
    <p>
  Carga objetivo: {Math.round(LIVE_ADJUSTMENTS[pendingEffort].loadFactor * 100)}%
  {' · '}Repeticiones: -{LIVE_ADJUSTMENTS[pendingEffort].repReduction}
  {' · '}Descanso: +{LIVE_ADJUSTMENTS[pendingEffort].extraRest}s
</p>
   {pendingEffort === 'exhausted' && <p>Si te encuentras muy fatigado, considera terminar la sesión. Ante dolor, mareo o malestar, detén el ejercicio.</p>}
    <h3>Audio</h3>
    <div className="reason-grid">
      {(['arcade','voice','silent'] as const).map(value => <button type="button" key={value} aria-pressed={audioMode === value} style={{ background: audioMode === value ? '#176b52' : undefined, color: audioMode === value ? '#fff' : undefined, border: audioMode === value ? '2px solid #7edfaf' : undefined, fontWeight: audioMode === value ? 800 : undefined }} onClick={() => {
        const settings = getTrainoAudioSettings();
        saveTrainoAudioSettings({ ...settings, mode: value });
        setAudioMode(value);
        setAudioTestStatus('');
        if (value === 'arcade') void unlockTrainoAudio();
      }}>{value === 'arcade' ? 'Arcade' : value === 'voice' ? 'Voz' : 'Silencio'}</button>)}
    </div>
    <p style={{ fontSize: 12, opacity: .85 }}>El modo de audio se guarda al seleccionarlo. El botón inferior aplica únicamente el esfuerzo.</p>
    {audioMode === 'arcade' && <button type="button" className="replace" onClick={() => { setAudioTestStatus('Probando Arcade…'); void testTrainoArcade().then(() => setAudioTestStatus('Sonido enviado. ¿Lo escuchaste?')).catch(() => setAudioTestStatus('No se pudo iniciar la prueba.')); }}>🔊 Probar Arcade</button>}
    {audioTestStatus && <p role="status" aria-live="polite">{audioTestStatus}</p>}
    <button type="button" className="primary" onClick={() => { setLiveEffort(pendingEffort); setMiniSettingsOpen(false); }}>Aplicar esfuerzo y continuar</button>
  </div>
</div>}
    {skipPrompt && <div className="replace-overlay" role="dialog" aria-modal="true" aria-label="Confirmar omisión">
      <div className="replace-sheet">
        <h2>¿Omitir {ex.nameEs}?</h2>
        <p>Quedan {Math.max(0, ex.sets - countDone(index))} series sin registrar. No se contarán como realizadas.</p>
        <div className="reason-grid">
          <button type="button" onClick={() => setSkipPrompt(false)}>Continuar ejercicio</button>
          <button type="button" onClick={skipCurrent}>Omitir y avanzar</button>
        </div>
      </div>
    </div>}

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
