import { useEffect, useRef, useState } from 'react';

type LogRow = { at: string; event: string; state: string; visibility: string; detail?: string };
const DURATION = 8;
const panel = { background:'#102538', border:'1px solid #28465e', borderRadius:16, padding:18, marginBottom:14 } as const;
const button = { width:'100%', minHeight:52, border:0, borderRadius:12, background:'#5ce1a6', color:'#052116', fontWeight:800, cursor:'pointer' } as const;

export function AudioTest() {
  const [seconds,setSeconds]=useState(DURATION);
  const [running,setRunning]=useState(false);
  const [volume,setVolume]=useState(1);
  const [state,setState]=useState('not-created');
  const [ambient,setAmbient]=useState('Sin comprobar');
  const [logs,setLogs]=useState<LogRow[]>([]);
  const endAt=useRef<number|null>(null);
  const ctx=useRef<AudioContext|null>(null);
  const master=useRef<GainNode|null>(null);
  const announced=useRef(new Set<number>());
  const volumeRef=useRef(volume); volumeRef.current=volume;

  const snapshot=(event:string,detail?:string)=>{
    const audioState=ctx.current?.state ?? 'not-created';
    setState(audioState);
    setLogs(old=>[...old.slice(-39),{at:new Date().toLocaleTimeString(),event,state:audioState,visibility:document.visibilityState,detail}]);
  };
  const ambientMode=()=>{
    const nav=navigator as Navigator & {audioSession?:{type:string}};
    if(!nav.audioSession){setAmbient('No disponible');snapshot('ambient','navigator.audioSession no disponible');return;}
    try{nav.audioSession.type='ambient';setAmbient(`Solicitada: ${nav.audioSession.type}`);snapshot('ambient',nav.audioSession.type);}catch(e){setAmbient('Rechazada');snapshot('ambient-error',String(e));}
  };
  const ensure=async(label:string)=>{
    ambientMode();
    try{
      if(!ctx.current || ctx.current.state==='closed'){
        ctx.current=new AudioContext(); master.current=ctx.current.createGain(); master.current.connect(ctx.current.destination);
        ctx.current.onstatechange=()=>snapshot('statechange');
        snapshot('context-created');
      }
      snapshot(`${label}-before-resume`);
      if(ctx.current.state!=='running') await ctx.current.resume();
      snapshot(`${label}-after-resume`);
      return ctx.current.state==='running';
    }catch(e){snapshot(`${label}-resume-error`,String(e));return false;}
  };
  const tone=(freq:number,duration=.18,delay=0)=>{
    if(!ctx.current||!master.current||ctx.current.state!=='running'){snapshot('tone-skipped',`freq=${freq}`);return;}
    master.current.gain.value=volumeRef.current;
    const o=ctx.current.createOscillator(),g=ctx.current.createGain(),t=ctx.current.currentTime+delay;
    o.type='triangle';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.9,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g).connect(master.current);o.start(t);o.stop(t+duration+.025);snapshot('tone-play',`freq=${freq}`);
  };
  const cue=(left:number)=>{if(left===3)tone(770);else if(left===2)tone(880);else if(left===1)tone(990);else if(left===0){tone(784,.16);tone(988,.18,.18);tone(1175,.28,.39);}};
  const start=async()=>{const ok=await ensure('start');if(!ok)return;announced.current.clear();endAt.current=Date.now()+DURATION*1000;setRunning(true);setSeconds(DURATION);tone(660,.16);tone(880,.19,.18);snapshot('test-start');};
  const reactivate=async()=>{const ok=await ensure('manual-reactivate');if(ok){tone(990,.15);tone(1175,.20,.18);}snapshot('manual-reactivate-result',ok?'running':'failed');};
  const copy=async()=>{const text=JSON.stringify({userAgent:navigator.userAgent,ambient,audioState:ctx.current?.state??'not-created',visibility:document.visibilityState,logs},null,2);try{await navigator.clipboard.writeText(text);snapshot('diagnostic-copied');}catch{snapshot('copy-failed');}};
  useEffect(()=>{const tick=()=>{if(endAt.current===null)return;const left=Math.max(0,Math.ceil((endAt.current-Date.now())/1000));setSeconds(left);if(left<=3&&!announced.current.has(left)){announced.current.add(left);cue(left);}if(left===0){endAt.current=null;setRunning(false);snapshot('test-end');}};const id=window.setInterval(tick,120);const vis=()=>snapshot('visibilitychange');const focus=()=>snapshot('focus');document.addEventListener('visibilitychange',vis);window.addEventListener('focus',focus);return()=>{clearInterval(id);document.removeEventListener('visibilitychange',vis);window.removeEventListener('focus',focus);};},[]);
  useEffect(()=>{if(master.current)master.current.gain.value=volume;},[volume]);

  return <main style={{maxWidth:620,minHeight:'100dvh',margin:'auto',padding:'28px 20px',color:'#eef6ff',background:'#06101c'}}>
    <a href="/" style={{color:'#7edfaf'}}>← Volver a Traino</a><h1>🎧 Traino Audio Diagnostic</h1>
    <p>Prueba aislada para detectar qué hace iOS/Safari con Web Audio cuando comienzas música.</p>
    <section style={panel}><strong>Estado AudioContext: {state}</strong><p>Visibilidad: {document.visibilityState} · Audio ambiental: {ambient}</p><label>Volumen: {Math.round(volume*100)}%</label><input style={{width:'100%',display:'block',margin:'12px 0'}} type="range" min="0" max="1" step=".05" value={volume} onChange={e=>setVolume(Number(e.target.value))}/><button type="button" style={button} disabled={running} onClick={()=>void start()}>▶ Iniciar Arcade 8 s</button><div style={{fontSize:44,textAlign:'center',fontWeight:900,margin:12}}>{`00:${String(seconds).padStart(2,'0')}`}</div><button type="button" className="replace" onClick={()=>void reactivate()}>↻ Reactivar Arcade</button></section>
    <section style={panel}><h2>Registro</h2><div style={{display:'grid',gap:6,maxHeight:300,overflow:'auto'}}>{logs.slice().reverse().map((r,i)=><div key={`${r.at}-${i}`} style={{fontSize:12,padding:8,borderRadius:8,background:'#0b1b2a'}}><b>{r.at} · {r.event}</b><br/>state={r.state} · visibility={r.visibility}{r.detail?` · ${r.detail}`:''}</div>)}</div><button type="button" className="replace" style={{marginTop:12}} onClick={()=>void copy()}>Copiar diagnóstico</button><button type="button" className="replace" style={{marginTop:12,marginLeft:8}} onClick={()=>setLogs([])}>Limpiar</button></section>
    <h3>Prueba exacta</h3><ol><li>Sin música, ejecuta Arcade y confirma sonido.</li><li>Inicia música desde Control Center.</li><li>Regresa a esta página sin pulsar Reactivar.</li><li>Ejecuta Arcade otra vez. Anota si se oye.</li><li>Si no se oye, pulsa Reactivar Arcade.</li><li>Pulsa Copiar diagnóstico y comparte el texto.</li></ol>
  </main>;
}
