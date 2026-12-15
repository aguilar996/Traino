import { useEffect, useState } from 'react';
import { clearTrainoAudioDiagnostics, getTrainoAudioDiagnostics, type TrainoAudioDiagnostic } from '../audio/trainoAudio';

export function AudioTest() {
  const [rows,setRows]=useState<TrainoAudioDiagnostic[]>(()=>getTrainoAudioDiagnostics());
  const [message,setMessage]=useState('Este registro viene del WorkoutPlayer real.');
  const refresh=()=>setRows(getTrainoAudioDiagnostics());
  useEffect(()=>{const id=window.setInterval(refresh,1000);return()=>window.clearInterval(id);},[]);
  const copy=async()=>{const payload={userAgent:navigator.userAgent,capturedAt:new Date().toISOString(),rows:getTrainoAudioDiagnostics()};try{await navigator.clipboard.writeText(JSON.stringify(payload,null,2));setMessage('Diagnóstico copiado.');}catch{setMessage('No se pudo copiar. Mantén pulsado el registro o prueba desde Safari normal.');}};
  return <main style={{maxWidth:680,minHeight:'100dvh',margin:'auto',padding:'28px 20px',color:'#eef6ff',background:'#06101c'}}>
    <a href="/" style={{color:'#7edfaf'}}>← Volver a Traino</a>
    <h1>🎧 Audio de WorkoutPlayer</h1>
    <p>Esta página no genera sonidos. Muestra los eventos guardados por el motor Arcade durante una sesión Guest o JD.</p>
    <p role="status" aria-live="polite">{message}</p>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,margin:'16px 0'}}>
      <button type="button" className="replace" onClick={refresh}>Actualizar</button>
      <button type="button" className="replace" onClick={()=>{clearTrainoAudioDiagnostics();refresh();setMessage('Registro limpiado.');}}>Limpiar</button>
    </div>
    <button type="button" className="primary" onClick={()=>void copy()}>Copiar diagnóstico</button>
    <section style={{background:'#102538',border:'1px solid #28465e',borderRadius:16,padding:14,marginTop:16}}>
      <strong>{rows.length} eventos guardados</strong>
      <div style={{display:'grid',gap:7,maxHeight:'60dvh',overflow:'auto',marginTop:12}}>
        {rows.length===0?<p>No hay eventos. Limpia, ejecuta una prueba en WorkoutPlayer y vuelve aquí.</p>:rows.slice().reverse().map((row,i)=><div key={`${row.at}-${i}`} style={{fontSize:12,padding:9,borderRadius:9,background:'#0b1b2a'}}>
          <b>{new Date(row.at).toLocaleTimeString()} · {row.event}</b><br/>
          {row.cue?`cue=${row.cue} · `:''}{row.mode?`mode=${row.mode} · `:''}state={row.contextState} · visibility={row.visibility}{row.outcome?` · outcome=${row.outcome}`:''}{row.detail?` · ${row.detail}`:''}
        </div>)}
      </div>
    </section>
    <h2>Prueba</h2>
    <ol><li>Limpia el registro.</li><li>Regresa a Traino y abre Guest.</li><li>Inicia sin música y confirma que Arcade suena.</li><li>Inicia música desde Control Center.</li><li>Continúa hasta que Arcade deje de sonar.</li><li>Sin recargar Traino, abre <code>/audiotest</code> y pulsa Copiar diagnóstico.</li></ol>
  </main>;
}
