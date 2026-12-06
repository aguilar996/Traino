import { useEffect, useMemo, useState } from 'react'; import { getCloudSyncStatus, getPendingSyncCount, flushCloudQueue } from '../storage/history';
import { exerciseCatalog } from '../data/exercises'; import { getDirectAccessoryDiagnostic } from '../coach/workoutGenerator'; import { getHistory } from '../storage/history'; import { getWeeklyMuscleWork, getEffectiveSets } from '../coach/muscleWork'; import type { MuscleGroup } from '../types/catalog';
import { getExerciseAvailability, setExerciseAvailability, type Availability } from '../storage/exerciseAvailability';

const statuses: { value: Availability; label: string }[] = [
  { value: 'confirmed', label: 'Confirmado' },
  { value: 'disabled', label: 'Desactivado' }
];
export function ExerciseSettings() {
  const [filter, setFilter] = useState('');  const [cloudStatus, setCloudStatus] = useState(() => getCloudSyncStatus()); const [pendingCount, setPendingCount] = useState(() => getPendingSyncCount());  useEffect(() => {   const updateCloudStatus = () => {     setCloudStatus(getCloudSyncStatus());     setPendingCount(getPendingSyncCount());   };    window.addEventListener('traino-cloud-status', updateCloudStatus);    updateCloudStatus();    return () => {     window.removeEventListener('traino-cloud-status', updateCloudStatus);   }; }, []);
  const [onlyHoist, setOnlyHoist] = useState(true);
  const [revision, setRevision] = useState(0); const accessoryDiagnostic = useMemo(() => getDirectAccessoryDiagnostic(), [revision]);  const weeklyMuscleWork = useMemo(   () => getWeeklyMuscleWork(getHistory()),   [] );  const muscleNames: Partial<Record<MuscleGroup, string>> = {   chest: 'Pecho',   back: 'Espalda',   shoulders: 'Hombros',   biceps: 'Bíceps',   triceps: 'Tríceps',   quadriceps: 'Cuádriceps',   hamstrings: 'Femoral',   glutes: 'Glúteos',   calves: 'Pantorrillas',   core: 'Core',   forearms: 'Antebrazos' };
  const items = useMemo(() => exerciseCatalog.filter(e => (!onlyHoist || e.equipment.includes('hoist')) && `${e.nameEs} ${e.nameEn}`.toLowerCase().includes(filter.toLowerCase())), [filter, onlyHoist]);
  void revision;
 return <section className="exercise-settings">  <div className="progression-card">   <small>TRAINO CLOUD</small>    <h2>Sincronización</h2>    <p role="status" aria-live="polite">   {cloudStatus === 'local' ? '📱 Solo almacenamiento local' : cloudStatus === 'loading' ? '⚪ Recuperando historial...' : cloudStatus === 'unavailable' ? '⚠️ Historial Cloud no disponible' : cloudStatus === 'conflict' ? '🔴 Conflicto de sincronización' : cloudStatus === 'syncing' ? '🔵 Sincronizando...' : cloudStatus === 'pending' ? '🟠 Pendiente de sincronización' : '🟢 Sincronizado'}   </p>    <p>     {pendingCount === 0       ? 'No hay entrenamientos pendientes.'       : `${pendingCount} entrenamiento(s) pendiente(s) de sincronizar.`}   </p>    <button     type="button"     className="replace" style={{ display: 'block', marginBottom: '16px' }}     onClick={() => void flushCloudQueue()}    disabled={cloudStatus === 'syncing' || cloudStatus === 'local' || cloudStatus === 'conflict' || pendingCount === 0}   >     Sincronizar ahora   </button>    <small>     Tus entrenamientos se guardan primero en este dispositivo.     La sincronización con Cloudflare D1 se realiza automáticamente.   </small> </div>

 <h2>Diagnóstico adaptativo</h2>{accessoryDiagnostic ? <div className="progression-card"><small>PRÓXIMO COMPLEMENTO DE 45 MIN</small><strong>{accessoryDiagnostic.exercise.nameEs}</strong><p>{accessoryDiagnostic.exercise.nameEn}</p><div className="last-sets">{accessoryDiagnostic.muscles.map(item => <div key={item.muscle}><span>{muscleNames[item.muscle] ?? item.muscle}</span><b>{item.directSets} directas · {item.indirectSets} indirectas</b></div>)}</div><p>Se propone para reforzar trabajo directo insuficiente en los últimos 7 días.</p></div> : <p>No hay un complemento directo necesario con los datos actuales.</p>}<h2>Trabajo muscular esta semana</h2>

 <p>
   Solo cuenta las series realmente registradas. El trabajo indirecto se
   muestra separado y no sustituye al trabajo directo.
 </p>

 <div className="settings-items">
   {Object.entries(weeklyMuscleWork)
     .filter(([muscle]) => muscle !== 'cardio')
     .map(([muscle, work]) => {
       const typedMuscle = muscle as MuscleGroup;

       return (
         <article key={muscle}>
           <strong>{muscleNames[typedMuscle] ?? muscle}</strong>

           <span>
             Directas: {work.directSets}
           </span>

           <span>
             Indirectas: {work.indirectSets}
           </span>

           <small>
             Volumen efectivo: {getEffectiveSets(work).toFixed(1)} series
           </small>
         </article>
       );
     })}
 </div>

 <h2>Disponibilidad de ejercicios</h2>
    <p>Confirma los movimientos que puedes realizar con el equipo y los accesorios reales. Los desactivados no se propondrán en rutinas nuevas.</p>
    <label className="settings-search-label">Buscar ejercicio<input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Nombre en español o inglés" /></label>
    <label className="settings-checkbox"><input type="checkbox" checked={onlyHoist} onChange={e => setOnlyHoist(e.target.checked)} /> Solo HOIST V4</label>
    <div className="settings-items">{items.map(ex => <article key={ex.id}>
      <strong>{ex.nameEs}</strong><small>{ex.nameEn}</small><span>Equipo: {ex.equipment.join(' + ')}</span>
      <div className="settings-status" role="group" aria-label={`Disponibilidad de ${ex.nameEs}`}>{statuses.map(status => <button key={status.value} type="button" aria-pressed={getExerciseAvailability(ex.id) === status.value} onClick={() => { setExerciseAvailability(ex.id, status.value); setRevision(n => n + 1); }}>{status.label}</button>)}</div>
    </article>)}</div>
    <p className="settings-note">Se guarda automáticamente en este navegador. Los ejercicios por verificar siguen disponibles para pruebas; desactiva cualquier ejercicio que no puedas realizar.</p>
  </section>;
}
