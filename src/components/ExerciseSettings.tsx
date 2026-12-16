import { useEffect, useMemo, useState } from 'react';
import { getCloudSyncStatus, getPendingSyncCount, flushCloudQueue, getHistory } from '../storage/history';
import { exerciseCatalog } from '../data/exercises';
import { getDirectAccessoryDiagnostic } from '../coach/workoutGenerator';
import { getWeeklyMuscleWork, getEffectiveSets } from '../coach/muscleWork';
import type { MuscleGroup } from '../types/catalog';
import { getExerciseAvailability, setExerciseAvailability, type Availability } from '../storage/exerciseAvailability';
import { getTrainoAudioSettings, saveTrainoAudioSettings, unlockTrainoAudio, playTrainoAudioCue, type TrainoAudioMode } from '../audio/trainoAudio';

const statuses: { value: Availability; label: string }[] = [
  { value: 'confirmed', label: 'Confirmado' }, { value: 'disabled', label: 'Desactivado' }
];
const muscleNames: Partial<Record<MuscleGroup, string>> = {
  chest: 'Pecho', back: 'Espalda', shoulders: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps',
  quadriceps: 'Cuádriceps', hamstrings: 'Femoral', glutes: 'Glúteos', calves: 'Pantorrillas',
  core: 'Core', forearms: 'Antebrazos'
};
const detailsStyle = { border: '1px solid #28465e', borderRadius: 15, padding: '14px 16px', marginBottom: 12, background: '#102538' } as const;
const summaryStyle = { cursor: 'pointer', fontWeight: 800, color: '#eef6ff', padding: '3px 0' } as const;

export function ExerciseSettings() {
  const [filter, setFilter] = useState('');
  const [onlyHoist, setOnlyHoist] = useState(true);
  const [revision, setRevision] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [cloudStatus, setCloudStatus] = useState(() => getCloudSyncStatus());
  const [pendingCount, setPendingCount] = useState(() => getPendingSyncCount());
  const [audio, setAudio] = useState(() => getTrainoAudioSettings());
  useEffect(() => {
    const update = () => { setCloudStatus(getCloudSyncStatus()); setPendingCount(getPendingSyncCount()); };
    window.addEventListener('traino-cloud-status', update);
    update();
    return () => window.removeEventListener('traino-cloud-status', update);
  }, []);
  useEffect(() => {
    const update = () => setHistoryRevision(n => n + 1);
    window.addEventListener('traino-history-updated', update);
    return () => window.removeEventListener('traino-history-updated', update);
  }, []);
  const accessoryDiagnostic = useMemo(() => getDirectAccessoryDiagnostic(), [revision, historyRevision]);
  const weeklyMuscleWork = useMemo(() => getWeeklyMuscleWork(getHistory()), [historyRevision]);
  const items = useMemo(() => exerciseCatalog.filter(ex =>
    (!onlyHoist || ex.equipment.includes('hoist')) &&
    `${ex.nameEs} ${ex.nameEn}`.toLowerCase().includes(filter.toLowerCase())
  ), [filter, onlyHoist]);
  const updateAudio = (mode: TrainoAudioMode, volume = audio.volume) => {
    const next = { mode, volume };
    setAudio(next);
    saveTrainoAudioSettings(next);
  };
  return <section className="exercise-settings">
    <h2>Ajustes de Traino</h2>
    <details style={detailsStyle} open>
      <summary style={summaryStyle}>🎧 Audio del Coach</summary>
      <p>Arcade es compatible con la música en las pruebas de iPhone. La voz puede pausar Spotify o Apple Music.</p>
      <fieldset style={{ border: 0, padding: 0 }}>
        <legend>Modo de audio</legend>
        {([
          ['arcade', '🔔 Arcade (recomendado)'],
          ['voice', '🗣️ Voz latina'],
          ['silent', '🔇 Silencio']
        ] as const).map(([value, label]) => <label key={value} style={{ display: 'block', margin: '12px 0' }}>
          <input type="radio" name="traino-audio-mode" checked={audio.mode === value} onChange={() => updateAudio(value)} /> {label}
        </label>)}
      </fieldset>
      <label htmlFor="traino-audio-volume">Volumen: {Math.round(audio.volume * 100)}%</label>
      <input id="traino-audio-volume" type="range" min="0" max="1" step="0.05" value={audio.volume}
        onChange={e => updateAudio(audio.mode, Number(e.target.value))} style={{ width: '100%', display: 'block', margin: '12px 0' }} />
     <button
  type="button"
  className="replace"
  disabled={audio.mode === 'silent'}
  onClick={async () => {
    await unlockTrainoAudio();

    if (audio.mode === 'voice') {
      playTrainoAudioCue(
        'series-next',
        'Serie 2 de 3'
      );
    } else {
      playTrainoAudioCue('work-complete');
    }
  }}
>
  {audio.mode === 'voice'
    ? '🗣️ Probar voz latina'
    : audio.mode === 'arcade'
      ? '🔔 Probar Arcade'
      : '🔇 Audio desactivado'}
</button>
      <p className="settings-note">Preferencia local de este navegador. La voz solo usa es-MX; si no hay voz mexicana instalada, permanece silenciosa.</p>
    </details>
    <details style={detailsStyle}>
      <summary style={summaryStyle}>☁️ Sincronización</summary>
      <div className="progression-card">
        <small>TRAINO CLOUD</small>
        <p role="status" aria-live="polite">{cloudStatus === 'local' ? '📱 Solo almacenamiento local' : cloudStatus === 'loading' ? '⚪ Recuperando historial...' : cloudStatus === 'unavailable' ? '⚠️ Historial Cloud no disponible' : cloudStatus === 'conflict' ? '🔴 Conflicto de sincronización' : cloudStatus === 'syncing' ? '🔵 Sincronizando...' : cloudStatus === 'pending' ? '🟠 Pendiente de sincronización' : '🟢 Sincronizado'}</p>
        <p>{pendingCount === 0 ? 'No hay entrenamientos pendientes.' : `${pendingCount} entrenamiento(s) pendiente(s) de sincronizar.`}</p>
        <button type="button" className="replace" onClick={() => void flushCloudQueue()}
          disabled={cloudStatus === 'syncing' || cloudStatus === 'local' || cloudStatus === 'conflict' || pendingCount === 0}>Sincronizar ahora</button>
        <p><small>Los entrenamientos se guardan primero en este dispositivo y luego se sincronizan con D1 cuando utilizas una cuenta.</small></p>
      </div>
    </details>
    <details style={detailsStyle}>
      <summary style={summaryStyle}>🧠 Diagnóstico adaptativo</summary>
      {accessoryDiagnostic ? <div className="progression-card">
        <small>PRÓXIMO COMPLEMENTO DE 45 MIN</small>
        <strong>{accessoryDiagnostic.exercise.nameEs}</strong>
        <p>{accessoryDiagnostic.exercise.nameEn}</p>
        <div className="last-sets">{accessoryDiagnostic.muscles.map(item => <div key={item.muscle}>
          <span>{muscleNames[item.muscle] ?? item.muscle}</span>
          <b>{item.directSets} directas · {item.indirectSets} indirectas</b>
        </div>)}</div>
        <p>Se propone para reforzar trabajo directo insuficiente en los últimos 7 días.</p>
      </div> : <p>No hay un complemento directo necesario con los datos actuales.</p>}
    </details>
    <details style={detailsStyle}>
      <summary style={summaryStyle}>💪 Trabajo muscular esta semana</summary>
      <p>Solo cuenta las series realmente registradas. El trabajo indirecto se muestra separado del directo.</p>
      <div className="settings-items">{Object.entries(weeklyMuscleWork)
        .filter(([muscle]) => muscle !== 'cardio')
        .map(([muscle, work]) => <article key={muscle}>
          <strong>{muscleNames[muscle as MuscleGroup] ?? muscle}</strong>
          <span>Directas: {work.directSets}</span>
          <span>Indirectas: {work.indirectSets}</span>
          <small>Volumen efectivo: {getEffectiveSets(work).toFixed(1)} series</small>
        </article>)}</div>
    </details>
    <details style={detailsStyle}>
      <summary style={summaryStyle}>🏋️ Disponibilidad de ejercicios</summary>
      <p>Confirma los movimientos que puedes realizar. Los desactivados no se propondrán en rutinas nuevas.</p>
      <label className="settings-search-label">Buscar ejercicio
        <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Nombre en español o inglés" />
      </label>
      <label className="settings-checkbox"><input type="checkbox" checked={onlyHoist} onChange={e => setOnlyHoist(e.target.checked)} /> Solo HOIST V4</label>
      <div className="settings-items">{items.map(ex => <article key={ex.id}>
        <strong>{ex.nameEs}</strong><small>{ex.nameEn}</small><span>Equipo: {ex.equipment.join(' + ')}</span>
        <div className="settings-status" role="group" aria-label={`Disponibilidad de ${ex.nameEs}`}>
          {statuses.map(status => <button key={status.value} type="button"
            aria-pressed={getExerciseAvailability(ex.id) === status.value}
            onClick={() => { setExerciseAvailability(ex.id, status.value); setRevision(n => n + 1); }}>{status.label}</button>)}
        </div>
      </article>)}</div>
      <p className="settings-note">Se guarda en este navegador. Desactiva los ejercicios que no puedas realizar.</p>
    </details>
  </section>;
}
