'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useI18n } from '@/i18n';
import HttpService from '@/services/HttpService';
import RefreshIcon from '@mui/icons-material/Refresh';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import MusicNoteOutlinedIcon from '@mui/icons-material/MusicNoteOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { API, mediaUrl, publicationAllowed, stamp, statusLabel, week } from './schedule';
import { Panel, RenderForm, ScheduleSettings, Upload } from './CompilationTools';
import './VideosHorizontales.scss';

function Badge({ status, en }) {
  return <span className="vh-status" data-state={status?.toLowerCase()}>{statusLabel(status, en)}</span>;
}

function External({ href, children }) {
  return href && /^https?:\/\//i.test(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer">{children} <OpenInNewIcon /></a>
    : <span>{children}</span>;
}

function Viewer({ item, slot, en, page, disabled, publish }) {
  const [cover, setCover] = useState(false);
  const [missing, setMissing] = useState('');
  const video = mediaUrl(item?.videoPath);
  const thumbnail = mediaUrl(item?.thumbnailPath);
  const fb = item?.facebook;
  const ytDone = !!item?.youtubeUrl || item?.status === 'PUBLISHED';
  return (
    <section className="vh-viewer" aria-label={en ? 'Preview' : 'Vista previa'}>
      <header>
        <strong>{item ? item.channel : slot?.channel || (en ? 'Preview' : 'Vista previa')}</strong>
        {item && <Badge status={item.status} en={en} />}
        {!!thumbnail && <div className="vh-switch">
          <button type="button" aria-pressed={!cover} onClick={() => setCover(false)}>{en ? 'Video' : 'Vídeo'}</button>
          <button type="button" aria-pressed={cover} onClick={() => setCover(true)}>{en ? 'Thumbnail' : 'Miniatura'}</button>
        </div>}
      </header>
      <div className="vh-screen">
        {missing && missing === (cover ? thumbnail : video) ? <span>{en ? 'Media unavailable.' : 'Archivo no disponible.'}</span>
          : thumbnail && (cover || !video) ?
            <picture><img src={thumbnail} alt={item.title} onError={() => setMissing(thumbnail)} /></picture>
          : video ? <video controls playsInline preload="metadata" poster={thumbnail} src={video} onError={() => setMissing(video)} />
          : <div className="vh-placeholder">
            <MovieOutlinedIcon />
            {slot && <strong>{stamp(slot.day,en,{day:'numeric',month:'long'})} · {slot.time}</strong>}
            {slot?.status === 'rendering' ? (en ? 'Rendering…' : 'Montaje en curso…') :
              en ? 'The preview will appear when a video is ready.' : 'La vista previa aparecerá al terminar el montaje.'}
          </div>}
      </div>
      {(item?.errorMessage || slot?.error) && <div className="vh-error">{item?.errorMessage || slot.error}</div>}
      {item && <>
        <h3>{item.title}</h3>
        <div className="vh-info">
          <span>#{item.id}</span>
          <span>{item.language?.toUpperCase()}</span>
          {item.modelsCount != null && <span>{item.modelsCount} {en ? 'models' : 'modelos'}</span>}
          <span>{item.duration}</span><span>{item.fileSize}</span>
          {video && <a href={video} download>{en ? 'Download MP4' : 'Descargar MP4'}</a>}
          {thumbnail && <a href={thumbnail} target="_blank" rel="noopener noreferrer">{en ? 'Open thumbnail' : 'Abrir miniatura'}</a>}
          {item.design?.mode && <span>YouTube · {item.design.mode === 'hybrid'
            ? (en ? 'Hybrid thumbnail' : 'Miniatura híbrida') : (en ? 'Local thumbnail' : 'Miniatura local')}</span>}
          {item.coverStatus && <span>YouTube · {en ? 'Thumbnail' : 'Miniatura'} · {statusLabel(item.coverStatus,en)}</span>}
        </div>
        {!!item.music?.length && <span className="vh-music"><MusicNoteOutlinedIcon /> {item.music.join(' · ')}</span>}
        {(item.description || item.tags?.length > 0) && <details>
          <summary>{en ? 'Description and tags' : 'Descripción y etiquetas'}</summary>
          <p className="vh-copy">{item.description}</p>
          <span>{item.tags?.join(' · ')}</span>
        </details>}
        <div className="vh-actions">
          {ytDone ? <External href={item.youtubeUrl}>YouTube</External> :
            <button type="button" disabled={disabled || !publicationAllowed(item,false)} onClick={() => publish(item,false)}>
              {item.status === 'FAILED' ? (en ? 'Retry on YouTube' : 'Reintentar en YouTube') : (en ? 'Publish on YouTube' : 'Publicar en YouTube')}
            </button>}
          {fb?.published || item.fbSynced ? <External href={fb?.url}>Facebook · {fb?.pageName}</External> :
            <button type="button" disabled={disabled || !publicationAllowed(item,true,page)} onClick={() => publish(item,true)}>
              {fb?.publishing ? (en ? 'Uploading…' : 'Subiendo…') : fb?.error ? (en ? 'Retry on Facebook' : 'Reintentar en Facebook') :
                (en ? 'Publish on Facebook' : 'Publicar en Facebook')}{page && ' · ' + page}
            </button>}
        </div>
        {(fb?.error || fb?.commentError) && <div className="vh-error">Facebook · {fb.error || fb.commentError}</div>}
      </>}
    </section>
  );
}

function Library({ history, models, en, select, active, preview }) {
  const [filter, setFilter] = useState('history');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(8);
  const catalogue = ['models','turn','rest'].includes(filter);
  const tabs = { history:en ? 'History' : 'Historial', failed:en ? 'Errors' : 'Errores', models:en ? 'Models' : 'Modelos',
    turn:en ? 'Selection' : 'Selección', rest:en ? 'Resting' : 'En descanso' };
  const entries = (catalogue ? models : history).filter(item => {
    if (filter === 'failed' && !(item.status === 'FAILED' || item.errorMessage || item.facebook?.error || item.facebook?.commentError)) return false;
    if (filter === 'turn' && !(item.isHero || item.status === 'turn' || item.status === 'hero')) return false;
    if (filter === 'rest' && item.status !== 'rest') return false;
    return [item.id, item.assetId, item.channel, item.title].join(' ').toLowerCase().includes(search.trim().toLowerCase());
  });
  if (filter === 'turn') entries.sort((a,b) => a.turnPosition - b.turnPosition);
  return (
    <section className="vh-library">
      <header>
        {Object.entries(tabs).map(([key,name]) => <button type="button" key={key} aria-pressed={filter === key}
          onClick={() => { setFilter(key); setLimit(8); setSearch(''); }}>{name}</button>)}
        <input type="search" value={search} onChange={e => { setSearch(e.target.value); setLimit(8); }}
          aria-label={en ? 'Search' : 'Buscar'} placeholder={en ? 'Search title, channel or ID' : 'Buscar título, canal o ID'} />
      </header>
      {entries.slice(0,limit).map(item => (
        <button type="button" key={item.id} className="vh-row" aria-pressed={!catalogue && item.id === active}
          onClick={() => catalogue ? preview(item) : select(item)}>
          {catalogue ? <span>#{item.assetId || item.id}</span> : <span>{item.channel}</span>}
          <strong>{item.title}</strong>
          {catalogue ? <>
            <span>{item.isHero ? (en ? 'Opening' : 'Apertura') : item.turnPosition ? '#' + item.turnPosition : tabs.rest}</span>
            <small>{item.uses ?? 0} {en ? 'uses' : 'usos'}</small>
          </> : <>
            <span>{stamp(item.publishedAt || item.createdAt, en)}</span>
            <span className="vh-platforms">
              <Badge status={item.status} en={en} />
              {(item.facebook?.error || item.facebook?.commentError) ? <b>FB · {tabs.failed}</b> : item.facebook?.published && <span>FB ✓</span>}
            </span>
          </>}
        </button>
      ))}
      {!entries.length && <p>{en ? 'No matching results.' : 'Sin resultados.'}</p>}
      {entries.length > limit && <button type="button" className="vh-more" onClick={() => setLimit(n => n+12)}>
        {en ? 'Show more' : 'Ver más'} · {limit}/{entries.length}
      </button>}
    </section>
  );
}

export default function VideosHorizontales() {
  const { lang } = useI18n();
  const en = lang === 'en';
  const http = useRef(new HttpService()).current;
  const [status, setStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [models, setModels] = useState([]);
  const [selection, setSelection] = useState(null);
  const [modal, setModal] = useState('');
  const [model, setModel] = useState(null);
  const [failure, setFailure] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [operation, setOperation] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [watch, setWatch] = useState(false);
  const lock = useRef(false);
  const revision = useRef(0);
  const top = useRef(null);
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    setRefreshing(true);
    try {
      const [state, log, catalog] = await Promise.all(['status','history','models?filter=all'].map(path => http.getData(API + '/' + path)));
      if (request !== revision.current) return;
      setStatus(state.data);
      setHistory(log.data.history || []);
      setModels(catalog.data.models || []);
      setFailure('');
      if (!state.data.v2?.busy) setWatch(false);
    } catch (e) {
      if (request === revision.current) setFailure(e.response?.data?.error || e.message);
    } finally {
      if (request === revision.current) setRefreshing(false);
    }
  }, [http]);
  useEffect(() => {
    refresh();
    return () => { revision.current = -1; };
  }, [refresh]);

  const config = status?.v2;
  const days = week(status);
  const today = config?.today || days[0]?.day;
  const slots = days.flatMap(day => day.entries);
  const next = slots.find(s => ['scheduled','pending'].includes(s.status));
  const day = days.find(d => d.day === selection?.day) || days[0];
  const slot = day?.entries.find(s => s.day === selection?.day && s.channel === selection?.channel);
  const selectedId = selection?.id ?? slot?.compilationId;
  const latest = status?.latest;
  const records = history.map(item => String(item.id) === String(latest?.id) ? { ...latest, ...item } : item);
  const current = selection ? records.find(r => String(r.id) === String(selectedId)) : records[0] || latest;
  const facebookPage = status?.kpis?.facebook?.pageToday;
  const processing = watch || config?.busy || records.some(r => r.facebook?.publishing) || slots.some(s => s.status === 'rendering');
  const disabled = !!operation || !!processing || !!failure;
  useEffect(() => {
    const timer = setInterval(() => { if (!lock.current) refresh(); }, processing ? 7000 : 60000);
    return () => clearInterval(timer);
  }, [refresh, processing]);

  const run = async (kind, action, reload = true) => {
    if (lock.current) return;
    lock.current = true;
    setOperation(kind);
    setError('');
    setNotice('');
    try {
      const message = await action();
      if (message) setNotice(message);
      if (reload) {
        setModal('');
        if (kind === 'generate') { setWatch(true); setSelection(null); }
        await refresh();
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message);
      if (reload) await refresh();
    } finally {
      lock.current = false;
      setOperation('');
    }
  };
  const publish = (item, fb) => {
    if (disabled || !publicationAllowed(item,fb,facebookPage)) return;
    const target = fb ? 'Facebook · ' + facebookPage : 'YouTube · ' + item.channel;
    const question = en ? 'Publish publicly now?' : '¿Publicar ahora de forma pública?';
    if (!confirm([question,target,'#' + item.id + ' · ' + item.title].join('\n'))) return;
    run('publish', async () => {
      await http.postData(API + (fb ? '/publish-facebook' : '/publish'), { compilationId:Number(item.id) });
      return en ? 'Request sent to ' + target : 'Solicitud enviada a ' + target;
    });
  };
  const open = key => { setError(''); setNotice(''); setModal(key); };
  const choose = s => setSelection({ day:s.day, channel:s.channel });
  const panelTitles = {
    settings:en ? 'Schedule settings' : 'Configurar horario',
    render:en ? 'New compilation' : 'Nueva recopilación',
    music:en ? 'Import approved music' : 'Importar música aprobada',
    clean:en ? 'Upload clean cuts' : 'Subir cortes limpios',
    model:model?.title,
  };
  const alerts = <>
    {operation && <div role="status" className="vh-note">{en ? 'Processing…' : 'Procesando…'}</div>}
    {error && <div role="alert" className="vh-error">{error}</div>}
  </>;
  const inventory = config?.inventory;
  const stats = [
    [en ? 'Models' : 'Modelos',inventory?.models ?? status?.kpis?.catalog?.total],
    [en ? 'Clean cuts available' : 'Cortes elegibles',inventory?.clean],
    [en ? 'Cuts uploaded' : 'Cortes subidos',config?.uploadedCuts],
    [en ? 'Legacy reels' : 'Reels anteriores',inventory?.legacy],
    [en ? 'Tracks' : 'Pistas',config?.tracks],
  ];

  return (
    <div className="vh-workspace">
      <div className="vh-head">
        <h2>{en ? 'Horizontal videos' : 'Vídeos horizontales'}</h2>
        {config && <span className="vh-status" data-state={config.enabled ? 'published' : 'paused'}>
          {config.enabled ? (en ? 'Automatic' : 'Automático') : (en ? 'Paused' : 'En pausa')}
        </span>}
        <div className="vh-actions">
          <button type="button" aria-label={en ? 'Refresh' : 'Actualizar'} onClick={refresh} disabled={refreshing || !!operation}><RefreshIcon /></button>
          <button type="button" onClick={() => open('settings')} disabled={!config || !!operation || !!failure}><SettingsOutlinedIcon />{config?.time || status?.kpis?.dailyTime} Bogotá</button>
          <button type="button" onClick={() => open('clean')} disabled={disabled || !config}><FileUploadOutlinedIcon />{en ? 'Clean cuts' : 'Cortes limpios'}</button>
          <button type="button" onClick={() => open('music')} disabled={disabled || !config}><MusicNoteOutlinedIcon />{en ? 'Music' : 'Música'}</button>
          <button type="button" className="vh-primary" onClick={() => open('render')} disabled={disabled || !config}><MovieOutlinedIcon />{en ? 'New compilation' : 'Nueva recopilación'}</button>
        </div>
      </div>
      {failure && <div role="alert" className="vh-error">{en ? 'Refresh failed' : 'Error al actualizar'} · {failure}</div>}
      {config?.lastError && <div role="alert" className="vh-error">{config.lastError}</div>}
      {!modal && alerts}
      {notice && <div role="status" className="vh-note">{notice}</div>}
      {processing && <div className="vh-note" role="status">{en ? 'Server processing · automatic refresh' : 'Procesando en el servidor · actualización automática'}</div>}
      {!status && refreshing && <p role="status">{en ? 'Loading schedule…' : 'Cargando agenda…'}</p>}
      {status && <>
        <nav aria-label={en ? 'Week in Bogotá' : 'Semana en Bogotá'} className="vh-week">
          {days.map(d => <button type="button" key={d.day} aria-pressed={d.day === day?.day}
            onClick={() => choose(d.entries.find(s => s.status === 'failed') || d.entries.find(s => s.compilationId) || d.entries[0])}>
            <span>{d.day === today ? (en ? 'Today' : 'Hoy') : stamp(d.day,en,{weekday:'short'})}</span>
            <strong>{stamp(d.day,en,{day:'numeric',month:'short'})}</strong>
            <span className="vh-markers">{d.entries.map(s => <i key={s.channel} data-state={s.status} title={s.channel + ' · ' + statusLabel(s.status,en)} />)}</span>
          </button>)}
        </nav>
        <div className="vh-main" ref={top}>
          <div className="vh-column">
            <section className="vh-slots">
              <header>
                <h3>{day ? stamp(day.day,en,{weekday:'long',day:'numeric',month:'long'}) : (en ? 'Schedule' : 'Agenda')}</h3>
                <small>Bogotá</small>
              </header>
              {day?.entries.map(s => <button key={s.channel} type="button" className="vh-slot" aria-pressed={slot === s} onClick={() => choose(s)}>
                <time>{s.time}</time><strong>{s.channel}</strong><Badge en={en} status={s.status} />
              </button>)}
              <footer>
                <span>{en ? 'Next slot' : 'Próximo turno'}</span>
                <strong>{next ? [next.channel, stamp(next.day,en,{day:'numeric',month:'short'}), next.time].join(' · ') : '—'}</strong>
                <span>{en ? 'Next Facebook page' : 'Próxima página de Facebook'}</span>
                <strong>{facebookPage || '—'}</strong>
              </footer>
            </section>
            <section className="vh-stats">
              <h3>{en ? 'Inventory' : 'Inventario'}</h3>
              <dl>{stats.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl>
            </section>
          </div>
          <Viewer key={current?.id || slot?.channel || 'empty'} item={current} slot={slot} en={en}
            page={facebookPage} disabled={disabled} publish={publish} />
        </div>
        <Library history={records} models={models} en={en} active={current?.id}
          select={item => { setSelection({id:item.id}); top.current?.scrollIntoView({ block:'start' }); }}
          preview={m => { setModel(m); open('model'); }} />
      </>}
      {modal && <Panel title={panelTitles[modal]} en={en} busy={!!operation} close={() => { setModal(''); setError(''); }}>
        {alerts}
        {modal === 'settings' && <ScheduleSettings config={config} http={http} run={run} en={en} busy={!!operation} />}
        {(modal === 'clean' || modal === 'music') && <Upload music={modal === 'music'} http={http} run={run} en={en} busy={!!operation} />}
        {modal === 'render' && <RenderForm status={status} channel={slot?.channel} models={models} http={http} run={run} en={en} busy={!!operation} />}
        {modal === 'model' && <>
          {model.videoPath && <video controls playsInline preload="metadata" src={mediaUrl(model.videoPath)} />}
          <p>#{model.assetId || model.id} · {model.duration}s · {model.uses ?? 0} {en ? 'uses' : 'usos'} · {stamp(model.lastUsedAt,en)}</p>
        </>}
      </Panel>}
    </div>
  );
}
