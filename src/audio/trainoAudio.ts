export type TrainoAudioMode = 'arcade' | 'voice' | 'silent';
export type TrainoAudioCue = 'exercise-name' | 'series-complete' | 'work-start' | 'rest-start' | 'rest-complete' | 'work-complete' | 'countdown-3' | 'countdown-2' | 'countdown-1';
export interface TrainoAudioSettings { mode: TrainoAudioMode; volume: number; }
const KEY = 'traino-audio-settings-v1';
const DEFAULTS: TrainoAudioSettings = { mode: 'arcade', volume: 1 };
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let initialized = false;
let lastCue = '';
let lastAt = 0;

export function getTrainoAudioSettings(): TrainoAudioSettings {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<TrainoAudioSettings>;
    return {
      mode: parsed.mode === 'arcade' || parsed.mode === 'voice' || parsed.mode === 'silent' ? parsed.mode : DEFAULTS.mode,
      volume: typeof parsed.volume === 'number' && Number.isFinite(parsed.volume) ? Math.min(1, Math.max(0, parsed.volume)) : 1
    };
  } catch { return { ...DEFAULTS }; }
}
export function saveTrainoAudioSettings(value: TrainoAudioSettings) {
  const safe = { mode: value.mode, volume: Math.min(1, Math.max(0, value.volume)) };
  localStorage.setItem(KEY, JSON.stringify(safe));
  window.dispatchEvent(new Event('traino-audio-settings-changed'));
}
function ambient() {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  try { if (nav.audioSession) nav.audioSession.type = 'ambient'; } catch { /* optional Safari API */ }
}
export async function unlockTrainoAudio(): Promise<void> {
  ambient();
  try {
    if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination); }
    if (ctx.state !== 'running') await ctx.resume();
    initialized = true;
  } catch { initialized = false; }
}
function tone(freq: number, duration = 0.19, delay = 0) {
  if (!ctx || !master || ctx.state !== 'running') return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.85, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.025);
}
function arcade(cue: TrainoAudioCue, volume: number) {
  if (!master) return;
  master.gain.value = volume;
  switch (cue) {
    case 'exercise-name': break;
    case 'series-complete': tone(784, .15); break;
    case 'work-start': tone(660, .16); tone(880, .19, .18); break;
    case 'rest-start': tone(660, .17); tone(490, .22, .18); break;
    case 'rest-complete': tone(740, .16); tone(990, .24, .19); break;
    case 'work-complete': tone(784, .16); tone(988, .18, .18); tone(1175, .28, .39); break;
    case 'countdown-3': tone(770, .18); break;
    case 'countdown-2': tone(880, .18); break;
    case 'countdown-1': tone(990, .21); break;
  }
}
const spoken: Record<TrainoAudioCue, string> = {
  'exercise-name': 'Siguiente ejercicio', 'series-complete': 'Serie completada',
  'work-start': 'Comenzamos', 'rest-start': 'Descanso', 'rest-complete': 'Descanso terminado',
  'work-complete': 'Completado', 'countdown-3': 'Tres', 'countdown-2': 'Dos', 'countdown-1': 'Uno'
};
function speak(text: string, volume: number) {
  if (!('speechSynthesis' in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'es-MX'; utterance.rate = 1.05; utterance.volume = volume;
  const voices = window.speechSynthesis.getVoices();
  const mexican = voices.filter(v => v.lang.toLowerCase().replace('_', '-') === 'es-mx');
  const femaleHint = /paulina|ximena|sofia|sophia|female|mujer|monica|mónica|sabina/i;
  const voice = mexican.find(v => femaleHint.test(v.name) && v.localService)
    ?? mexican.find(v => femaleHint.test(v.name))
;
  // Do not silently substitute a Spanish-from-Spain voice.
  if (!voice) return;
  utterance.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
export function playTrainoAudioCue(cue: TrainoAudioCue, exerciseName?: string) {
  const settings = getTrainoAudioSettings();
  if (settings.mode === 'silent') return;
  const now = Date.now();
  if (lastCue === cue && now - lastAt < 500) return;
  lastCue = cue; lastAt = now;
  if (settings.mode === 'voice') {
    ambient();
    if (cue === 'work-complete') return;
    speak(cue === 'exercise-name' && exerciseName ? exerciseName : cue === 'work-start' && exerciseName ? `${exerciseName}. Comenzamos.` : spoken[cue], settings.volume);
  } else if (initialized) arcade(cue, settings.volume);
}
export function stopTrainoVoice() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
