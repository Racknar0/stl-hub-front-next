'use client';
import React, { useEffect, useRef, useState } from 'react';
import HttpService from '@/services/HttpService';
import './ai-providers.scss';

const api = new HttpService();
const route = '/ai/providers';
const fields = {
  reels:['Reels y tendencias', 'Reels and trends'],
  pinterest:['Pinterest', 'Pinterest'],
  assets:['Fichas de modelos', 'Model listings'],
  batch:['Upload Batch · Fotos y clasificación', 'Upload Batch · Photos and classification'],
  translation:['Live Translate · Texto', 'Live Translate · Text'],
  support:['Lía · Conversaciones', 'Lía · Conversations'],
};
const dollars = micros => '$' + (micros / 1e6).toFixed(4);

export default function AiProviders({ en }) {
  const t = (es,english) => en ? english : es;
  const [data,setData] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const key = useRef(null);
  useEffect(()=>{
    let live = true;
    api.getData(route).then(({data})=>{if (live) setData(data);})
      .catch(()=>{if (live) setError('CONFIG_UNAVAILABLE');});
    return ()=>{live = false;};
  },[]);
  const all = name => setData({...data,providers:Object.fromEntries(Object.keys(fields).map(k=>[k,name]))});
  async function save() {
    setBusy(true);
    setError('');
    setMessage('');
    const {providers,fallback,monthlyUsd,revision} = data;
    try {
      const result = await api.postData(route,{providers,fallback,monthlyUsd:Number(monthlyUsd),revision,key:key.current.value.trim()});
      setData(result.data);
      setMessage(t('Cambios guardados. Se aplican a las próximas solicitudes.','Saved. Changes apply to future requests.'));
    } catch(e) {
      const code = e.response?.data?.error;
      setError(typeof code === 'string' && /^[A-Z0-9_]{2,36}$/.test(code) ? code : 'UNAVAILABLE');
    } finally { if (key.current) key.current.value = ''; setBusy(false); }
  }
  if (!data) return <p role="status">{error || t('Cargando proveedores…','Loading providers…')}</p>;
  const {usage,providers} = data;
  return <div className="ai-providers">
    <section>
      <div className="ai-head"><h2>{t('Proveedor por módulo','Provider by module')}</h2>
        <div>{['openai','gemini'].map(p=><button key={p} onClick={()=>all(p)} disabled={busy} type="button">
          {t('Todo con ', 'All with ')}{p==='openai'?'OpenAI':'Gemini'}</button>)}</div>
      </div>
      {Object.entries(fields).map(([id,labels])=><label key={id} className="ai-module">
        <span>{labels[en?1:0]}{usage.byArea[id]>0 && <small> · {dollars(usage.byArea[id])}</small>}</span>
        <select value={providers[id]} disabled={busy} onChange={e=>setData({...data,providers:{...providers,[id]:e.target.value}})}>
          <option value="gemini">Google Gemini</option>
          <option value="openai">OpenAI</option>
        </select>
      </label>)}
      <p>{t('La búsqueda por similitud y la voz de Live Translate siguen en Google. Los vídeos horizontales se montan localmente.','Similarity search and Live Translate voice stay on Google. Horizontal videos use local rendering.')}</p>
    </section>
    <section>
      <div className="ai-head"><h2>OpenAI</h2><strong>{data.connected ? t('Clave configurada','Key configured') : t('Sin clave','No key')}</strong></div>
      <p>{data.model} · {usage.cycle} UTC</p>
      <div className="ai-cost">{dollars(usage.used)} <small> / {data.monthlyUsd} USD</small></div>
      <progress value={usage.used} max={Math.max(1,Number(data.monthlyUsd) * 1e6)} aria-label={t('Consumo estimado','Estimated usage')} />
      <p>{usage.calls} {t('solicitudes','requests')} · {usage.errors} {t('errores','errors')} · {usage.fallbacks} {t('respaldos con Gemini','Gemini fallbacks')}</p>
      {usage.lastError && <p>{t('Último error','Last error')} · {usage.lastError.area} · {usage.lastError.code} · {new Date(usage.lastError.at).toLocaleString()}</p>}
      <label>{t('Límite mensual de OpenAI en USD','Monthly OpenAI limit in USD')}
        <input type="number" min="1" max="100" step="1" disabled={busy} value={data.monthlyUsd}
          onChange={e=>setData({...data,monthlyUsd:e.target.value})}/></label>
      <p>{t('Estimación del uso de este servidor por mes natural. Incluye reservas de solicitudes en curso.','Estimated use on this server per calendar month, including pending requests.')}</p>
      <label>{t('Clave de API de OpenAI','OpenAI API key')}
        <input ref={key} type="password" autoComplete="new-password" spellCheck={false} maxLength={460} disabled={busy}
          placeholder={data.connected?t('Vacío conserva la actual','Leave blank to keep current key'):'sk-…'} /></label>
      <p>{t('Se valida con una consulta breve antes de activar OpenAI. La clave se guarda solo en el servidor.','A brief request checks the key before activation. The key is saved on the server only.')}</p>
      <label className="ai-switch"><input type="checkbox" checked={data.fallback} disabled={busy} onChange={e=>setData({...data,fallback:e.target.checked})}/>
        {t('Usar Gemini si hay fallos técnicos o se agota el límite. Puede generar costes en Google.','Use Gemini on technical failures or at the limit. Google charges may apply.')}</label>
      {error && <p role="alert">{t('No se pudo confirmar el cambio.','Could not confirm this change.')} {error}</p>}
      {message && <p role="status">{message}</p>}
      <button type="button" className="ai-save" disabled={busy || !Number.isInteger(Number(data.monthlyUsd)) || data.monthlyUsd<1 || data.monthlyUsd>100}
        onClick={save}>{busy?t('Comprobando…','Checking…'):t('Validar y guardar','Validate and save')}</button>
    </section>
  </div>;
}
