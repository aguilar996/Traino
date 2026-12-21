export type TrainoAudioMode = 'arcade' | 'voice' | 'silent';
export type TrainoAudioCue = 'exercise-name' | 'series-complete' | 'work-start' | 'rest-start' | 'rest-complete' | 'work-complete'| 'series-next'| 'countdown-3' | 'countdown-2' | 'countdown-1';
export interface TrainoAudioSettings { mode: TrainoAudioMode; volume: number; }
export interface TrainoAudioDiagnostic { at: string; event: string; cue?: TrainoAudioCue; mode?: TrainoAudioMode; contextState: string; visibility: string; outcome?: string; detail?: string; }
const KEY = 'traino-audio-settings-v1';
const DIAGNOSTIC_KEY = 'traino-audio-diagnostic-v1';
const DEFAULTS: TrainoAudioSettings = { mode: 'arcade', volume: 1 };
const CUE_TTL_MS = 1500;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let resumePending: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let listenersInstalled = false;
let lastCue = '';
let lastAt = 0;
let pendingCue: { cue: TrainoAudioCue; volume: number; createdAt: number } | null = null;

function diagnostic(event: string, data: Partial<TrainoAudioDiagnostic> = {}) {
  const row: TrainoAudioDiagnostic = { at: new Date().toISOString(), event, contextState: ctx?.state ?? 'missing', visibility: document.visibilityState, ...data };
  try {
    const old = JSON.parse(localStorage.getItem(DIAGNOSTIC_KEY) ?? '[]') as TrainoAudioDiagnostic[];
    localStorage.setItem(DIAGNOSTIC_KEY, JSON.stringify([...old.slice(-119), row]));
  } catch { /* diagnostics are optional */ }
  console.info('[Traino Audio]', row);
}
export function getTrainoAudioDiagnostics(): TrainoAudioDiagnostic[] {
  try { return JSON.parse(localStorage.getItem(DIAGNOSTIC_KEY) ?? '[]') as TrainoAudioDiagnostic[]; }
  catch { return []; }
}
export function clearTrainoAudioDiagnostics() { localStorage.removeItem(DIAGNOSTIC_KEY); }
export function getTrainoAudioSettings(): TrainoAudioSettings {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<TrainoAudioSettings>;
    return {
      mode: parsed.mode === 'arcade' || parsed.mode === 'voice' || parsed.mode === 'silent' ? parsed.mode : DEFAULTS.mode,
      volume: typeof parsed.volume === 'number' && Number.isFinite(parsed.volume) ? Math.min(1, Math.max(0, parsed.volume)) : 1
    };
  } catch { return { ...DEFAULTS }; }
}
function clearPending(reason: string) {
  if (pendingCue) diagnostic('pending-discarded', { cue: pendingCue.cue, outcome: reason });
  pendingCue = null;
}
export function saveTrainoAudioSettings(value: TrainoAudioSettings) {
  const safe = { mode: value.mode, volume: Math.min(1, Math.max(0, value.volume)) };
  localStorage.setItem(KEY, JSON.stringify(safe));
  if (safe.mode !== 'arcade') clearPending('mode-changed');
  window.dispatchEvent(new Event('traino-audio-settings-changed'));
  diagnostic('settings-saved', { mode: safe.mode, detail: `volume=${safe.volume}` });
}
function ambient() {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (!nav.audioSession) { diagnostic('ambient-unavailable'); return; }
  try { if (nav.audioSession.type !== 'playback') nav.audioSession.type = 'playback'; diagnostic('ambient-set', { detail: nav.audioSession.type }); }
  catch (error) { diagnostic('ambient-error', { detail: String(error) }); }
}
function tone(freq: number, duration = .19, delay = 0) {
  if (!ctx || !master || ctx.state !== 'running') { diagnostic('tone-skipped', { outcome: ctx?.state ?? 'missing', detail: `freq=${freq}` }); return; }
  const start = ctx.currentTime + delay, oscillator = ctx.createOscillator(), gain = ctx.createGain();
  oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(.85, start + .015);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain).connect(master);
  oscillator.start(start); oscillator.stop(start + duration + .025);
  diagnostic('tone-play', { outcome: 'scheduled', detail: `freq=${freq}` });
}
function arcade(cue: TrainoAudioCue, volume: number) {
  if (!master) { diagnostic('arcade-skipped', { cue, outcome: 'master-missing' }); return; }
  master.gain.value = volume;
  switch (cue) {
    case 'exercise-name': break;
    case 'series-complete': tone(784, .15); break;
    case 'work-start': tone(660, .16); tone(880, .19, .18); break;
    case 'rest-start': tone(660, .17); tone(490, .22, .18); break;
    case 'rest-complete': tone(740, .16); tone(990, .24, .19); break;
    case 'work-complete': tone(784, .16); tone(988, .18, .18); tone(1175, .28, .39); break;
  case 'series-next':
  tone(740, .16);
  tone(990, .24, .19);
  break;
    case 'countdown-3': tone(770, .18); break;
    case 'countdown-2': tone(880, .18); break;
    case 'countdown-1': tone(990, .21); break;
  }
}
function flushPendingCue() {
  if (!pendingCue || !ctx || ctx.state !== 'running') return;
  const queued = pendingCue;
  pendingCue = null;
  const age = Date.now() - queued.createdAt;
  if (age > CUE_TTL_MS || document.hidden || getTrainoAudioSettings().mode !== 'arcade') {
    diagnostic('pending-discarded', { cue: queued.cue, outcome: age > CUE_TTL_MS ? 'expired' : 'hidden-or-mode-changed', detail: `age=${age}` });
    return;
  }
  arcade(queued.cue, queued.volume);
  diagnostic('pending-played', { cue: queued.cue, mode: 'arcade', outcome: 'recovered', detail: `age=${age}` });
}
function scheduleRetry() {
  if (retryTimer !== null || document.hidden || getTrainoAudioSettings().mode !== 'arcade') return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (ctx && ctx.state !== 'running' && !document.hidden && getTrainoAudioSettings().mode === 'arcade') {
      diagnostic('resume-retry');
      void resumeExistingAudio('retry', false);
    }
  }, 250);
}
async function resumeExistingAudio(source: string, allowRetry = true): Promise<void> {
  if (!ctx || ctx.state === 'closed') { diagnostic('resume-skipped', { outcome: 'missing-or-closed', detail: source }); return; }
  if (document.hidden) { diagnostic('resume-skipped', { outcome: 'hidden', detail: source }); return; }
  ambient();
  if (ctx.state === 'running') { flushPendingCue(); return; }
  if (resumePending) { diagnostic('resume-skipped', { outcome: 'already-pending', detail: source }); return resumePending; }
  diagnostic('resume-before', { detail: source });
  resumePending = ctx.resume()
    .then(() => {
      diagnostic('resume-after', { outcome: ctx?.state, detail: source });
      if (ctx?.state === 'running') flushPendingCue();
      else if (allowRetry) scheduleRetry();
    })
    .catch(error => {
      diagnostic('resume-error', { outcome: 'failed', detail: String(error) });
      if (allowRetry) scheduleRetry();
    })
    .finally(() => { resumePending = null; });
  return resumePending;
}
function installRecoveryListeners() {
  if (listenersInstalled) return;
  listenersInstalled = true;
  const recover = () => { if (getTrainoAudioSettings().mode === 'arcade') void resumeExistingAudio('interaction'); };
  document.addEventListener('pointerdown', recover, { passive: true });
  window.addEventListener('focus', recover);
  document.addEventListener('visibilitychange', () => {
    diagnostic('visibilitychange');
    if (!document.hidden && getTrainoAudioSettings().mode === 'arcade') void resumeExistingAudio('visible');
  });
  diagnostic('recovery-listeners-installed');
}
export async function unlockTrainoAudio(): Promise<void> {
  ambient();
  try {
    if (!ctx || ctx.state === 'closed') {
      ctx = new AudioContext();
      ctx.onstatechange = () => diagnostic('statechange', { outcome: ctx?.state });
      master = ctx.createGain(); master.connect(ctx.destination);
      diagnostic('context-created');
    }
    installRecoveryListeners();
    await resumeExistingAudio('unlock');
  } catch (error) { diagnostic('unlock-error', { outcome: 'failed', detail: String(error) }); }
}
const spoken: Record<TrainoAudioCue, string> = {
  'exercise-name': 'Siguiente ejercicio','series-next': 'Siguiente serie', 'series-complete': 'Serie completada',
  'work-start': 'Comenzamos', 'rest-start': 'Descanso', 'rest-complete': 'Descanso terminado',
  'work-complete': 'Completado', 'countdown-3': 'Tres', 'countdown-2': 'Dos', 'countdown-1': 'Uno'
};
function speak(text: string, volume: number) {
  if (!('speechSynthesis' in window)) { diagnostic('voice-skipped', { outcome: 'unsupported' }); return; }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'es-MX'; utterance.rate = 1.05; utterance.volume = volume;
  const voices = window.speechSynthesis.getVoices();
  const mexican = voices.filter(v => v.lang.toLowerCase().replace('_', '-') === 'es-mx');
  const femaleHint = /paulina|ximena|sofia|sophia|female|mujer|monica|mónica|sabina/i;
  const voice = mexican.find(v => femaleHint.test(v.name) && v.localService) ?? mexican.find(v => femaleHint.test(v.name));
  if (!voice) { diagnostic('voice-skipped', { outcome: 'no-es-mx-female' }); return; }
  utterance.voice = voice;
  window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
  diagnostic('voice-play', { outcome: 'scheduled', detail: text });
}
export async function testTrainoArcade(): Promise<void> {
  diagnostic('arcade-test-request');

  await unlockTrainoAudio();

  if (!ctx || ctx.state !== 'running') {
    diagnostic('arcade-test-failed', {
      outcome: ctx?.state ?? 'missing'
    });
    return;
  }

  arcade('work-start', getTrainoAudioSettings().volume);

  diagnostic('arcade-test-played', {
    outcome: 'scheduled'
  });
}
export function playTrainoAudioCue(cue: TrainoAudioCue, exerciseName?: string) {
  const settings = getTrainoAudioSettings();
  diagnostic('cue-request', { cue, mode: settings.mode });
  if (settings.mode === 'silent') { clearPending('silent'); diagnostic('cue-skipped', { cue, mode: settings.mode, outcome: 'silent' }); return; }
  const now = Date.now();
  if (lastCue === cue && now - lastAt < 500) { diagnostic('cue-skipped', { cue, mode: settings.mode, outcome: 'duplicate' }); return; }
  lastCue = cue; lastAt = now;
  if (settings.mode === 'voice') {
    clearPending('voice-mode'); ambient();
    
    if (cue === 'work-complete') { diagnostic('cue-skipped', { cue, mode: settings.mode, outcome: 'voice-work-complete-disabled' }); return; }
    const text =   cue === 'series-next' && exerciseName     ? `Descanso terminado. ${exerciseName}.`     : cue === 'exercise-name' && exerciseName       ? exerciseName       : cue === 'work-start' && exerciseName         ? `${exerciseName}. Comenzamos.`         : spoken[cue];  speak(text, settings.volume);
  } else if (ctx?.state === 'running') {
    clearPending('superseded-by-live-cue');
    arcade(cue, settings.volume);
    diagnostic('cue-played', { cue, mode: settings.mode, outcome: 'arcade' });
  } else {
    // Only the newest cue survives; stale countdown numbers must not replay later.
    pendingCue = { cue, volume: settings.volume, createdAt: now };
    diagnostic('cue-pending', { cue, mode: settings.mode, outcome: ctx?.state ?? 'missing' });
    void resumeExistingAudio('cue');
  }
}
export function stopTrainoVoice() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); clearPending('voice-stopped'); diagnostic('voice-stopped'); }
