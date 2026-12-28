'use client';
import React, { useEffect, useState } from 'react';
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
const dollars = micros => micros > 0 && micros < 50 ? '< $0.0001' : '$' + (micros / 1e6).toFixed(4);

export default function AiProviders({ en }) {
  const t = (es,english) => en ? english : es;
  const [data,setData] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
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
    const {providers,fallback,monthlyUsd,revision,thumbnails} = data;
    try {
      const result = await api.postData(route,{providers,fallback,monthlyUsd:Number(monthlyUsd),revision,thumbnails});
      setData(result.data);
      setMessage(t('Cambios guardados. Se aplican a las próximas solicitudes.','Saved. Changes apply to future requests.'));
    } catch(e) {
      const code = e.response?.data?.error;
      setError(typeof code === 'string' && /^[A-Z0-9_]{2,36}$/.test(code) ? code : 'UNAVAILABLE');
    } finally { setBusy(false); }
  }
  if (!data) return <p role="status">{error || t('Cargando proveedores…','Loading providers…')}</p>;
  const {usage,providers,geminiUsage:gemini} = data;
  const locale = en ? 'en-US' : 'es-CO';
  const googleSummary = row => [
    row.calls + ' ' + (row.calls === 1 ? t('solicitud','request') : t('solicitudes','requests')),
    row.measured ? row.tokens.toLocaleString(locale) + ' tokens' : null,
    row.priced ? dollars(row.used) : null,
  ].filter(Boolean).join(' · ');
  const moduleUsage = id => {
    const openai = usage.byArea[id];
    const google = gemini?.byArea[id];
    if (openai == null && !google) return null;
    return <small className="ai-breakdown">
      {openai != null && <span>OpenAI · {dollars(openai)}</span>}
      {google && <span>Gemini · {googleSummary(google)}</span>}
    </small>;
  };
  const status = ready => <strong className={ready ? 'is-ready' : 'is-missing'}>
    {ready ? t('Configurado','Configured') : t('Sin configurar','Not configured')}</strong>;
  return <div className="ai-providers">
    <section>
      <div className="ai-head"><h2>{t('Proveedor por módulo','Provider by module')}</h2>
        <div>{['openai','gemini'].map(p=><button key={p} onClick={()=>all(p)} disabled={busy} type="button">
          {t('Los 6 con ', 'All 6 with ')}{p==='openai'?'OpenAI':'Gemini'}</button>)}</div>
      </div>
      {Object.entries(fields).map(([id,labels])=><label key={id} className="ai-module">
        <span>{labels[en?1:0]}{moduleUsage(id)}</span>
        <select value={providers[id]} disabled={busy} onChange={e=>setData({...data,providers:{...providers,[id]:e.target.value}})}>
          <option value="gemini">Google Gemini</option>
          <option value="openai">OpenAI</option>
        </select>
      </label>)}
      <div className="ai-head ai-budget"><h2>{t('Vídeos horizontales','Horizontal videos')}</h2></div>
      <label className="ai-module">
        <span>{t('Miniaturas','Thumbnails')}{moduleUsage('thumbnails')}</span>
        <select value={data.thumbnails} disabled={busy || !data.thumbnails} onChange={e=>setData({...data,thumbnails:e.target.value})}>
          <option value="openai">{t('OpenAI + local','OpenAI + local')}</option>
          <option value="local">{t('Solo local','Local only')}</option>
        </select>
      </label>
      <p>{t('En los largos de YouTube se reutiliza el fondo. OpenAI diseña y verifica un titular por vídeo según la figura principal. Cada diseño nuevo consume API. Si falla, se usa la reserva local.',
        'YouTube long videos reuse a background. OpenAI designs and checks a headline for each video based on its main figure. Each new design uses the API. A local backup is available.')}</p>
      <div className="ai-head ai-budget"><h2>{t('Solo Google Gemini','Google Gemini only')}</h2></div>
      <div className="ai-fixed">{t('Live Translate · Voz','Live Translate · Voice')}{moduleUsage('audio')}</div>
      <div className="ai-fixed">{t('Búsqueda por similitud e indexación','Similarity search and indexing')}{moduleUsage('similarity')}</div>
    </section>
    <section>
      <div className="ai-head"><h2>{t('Consumo mensual','Monthly usage')}</h2><span>{usage.cycle} UTC</span></div>
      <div className="ai-head ai-budget"><h3>OpenAI</h3>{status(data.connected)}</div>
      <div className="ai-cost">{dollars(usage.used)} <small> / {data.monthlyUsd} USD</small></div>
      <progress value={usage.used} max={Math.max(1,Number(data.monthlyUsd) * 1e6)} aria-label={t('Consumo estimado de OpenAI','Estimated OpenAI usage')} />
      <p>{usage.calls} {t('solicitudes','requests')} · {usage.errors} {t('errores','errors')} · {usage.fallbacks} {t('respaldos con Gemini','Gemini fallbacks')}</p>
      {usage.lastError && <p>{t('Último error','Last error')} · {usage.lastError.area} · {usage.lastError.code} · {new Date(usage.lastError.at).toLocaleString()}</p>}
      <p>{t('Texto','Text')} · {data.model}{usage.byArea.thumbnails != null && <> · {t('Miniaturas','Thumbnails')} {dollars(usage.byArea.thumbnails)}</>}</p>
      <div className="ai-head ai-budget"><h3>Google Gemini</h3>{status(data.google)}</div>
      {gemini?.calls ? <>
        <div className="ai-cost">{gemini.priced ? dollars(gemini.used) : t('Sin estimación','No estimate')}
          {gemini.measured > 0 && <small> · {gemini.tokens.toLocaleString(locale)} tokens</small>}
        </div>
        <p>{gemini.calls} {t('solicitudes','requests')} · {gemini.errors} {t('errores','errors')} · {gemini.fallbacks} {t('de respaldo','fallbacks')}</p>
        <p>{t('Desde el ','Since ')}{new Date(gemini.since).toLocaleDateString(locale,{timeZone:'UTC'})} UTC · {t('Coste estimado para','Estimated cost for')} {gemini.priced}/{gemini.calls} {t('solicitudes','requests')}.</p>
      </> : <p>{t('Sin solicitudes registradas este mes. El seguimiento empieza con la próxima llamada a Gemini.',
        'No requests recorded this month. Tracking starts with the next Gemini call.')}</p>}
      <p>{t('Estimaciones de este servidor. OpenAI incluye reservas. Gemini usa tarifas estándar cuando hay datos suficientes. Consulta el importe real en cada proveedor.',
        'Estimates for this server. OpenAI includes reservations. Gemini applies standard rates where data is available. Check each provider for actual charges.')}</p>
      <div className="ai-head ai-budget"><h3>{t('Presupuesto y respaldo','Budget and fallback')}</h3></div>
      <label>{t('Límite mensual de OpenAI en USD','Monthly OpenAI limit in USD')}
        <input type="number" min="1" max="100" step="1" disabled={busy} value={data.monthlyUsd}
          onChange={e=>setData({...data,monthlyUsd:e.target.value})}/></label>
      <label className="ai-switch"><input type="checkbox" checked={data.fallback} disabled={busy} onChange={e=>setData({...data,fallback:e.target.checked})}/>
        {t('Usar Gemini en los seis módulos si falla OpenAI o se agota el límite. Google se factura aparte.',
          'Use Gemini for the six modules if OpenAI fails or reaches its limit. Google bills separately.')}</label>
      {error && <p role="alert">{t('No se pudo confirmar el cambio.','Could not confirm this change.')} {error}</p>}
      {message && <p role="status">{message}</p>}
      <button type="button" className="ai-save" disabled={busy || !Number.isInteger(Number(data.monthlyUsd)) || data.monthlyUsd<1 || data.monthlyUsd>100}
        onClick={save}>{busy?t('Comprobando…','Checking…'):t('Validar y guardar','Validate and save')}</button>
    </section>
  </div>;
}
