'use client';
import React, { useState, useEffect, useRef, useCallback, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import HttpService from '@/services/HttpService';
import { useI18n } from '@/i18n';
import PlatformIcon from '@/components/dashboard/SocialConnections/PlatformIcon';
import { CONNECTIONS_EVENT } from '@/components/dashboard/SocialConnections/SocialConnections';
import '../pinterest/PinterestCalendar.scss';
import '../pinterest/PinterestRedesign.scss';
import { ChannelStrip, belongsTo, connectionLabels, PlanTools } from './OriginalPlans';
import { textReview } from './textReview';
import './ReelsPublisher.scss';

const PLATFORMS = [
  { key: 'instagram', label: 'Instagram Reels', short: 'IG', maxSec: 900, linkHint: null },
  { key: 'facebook', label: 'Facebook Reels', short: 'FB', maxSec: 90, linkHint: 'Link en el primer comentario (automático, con UTM)' },
  // YouTube queda para más adelante: se muestra en gris y no se puede elegir
  { key: 'youtube', label: 'YouTube Shorts', short: 'YT', maxSec: 180, linkHint: 'Link al final de la descripción (automático, con UTM)' },
  { key: 'threads', label: 'Threads', short: 'TH', maxSec: 300, linkHint: 'Link clicable al final del texto (automático, con UTM)' },
  { key: 'pinterest', label: 'Pinterest', short: 'PI', maxSec: 900, linkHint: 'El pin lleva directo a la página del modelo en inglés' },
  { key: 'bluesky', label: 'Bluesky', short: 'BS', maxSec: 180, linkHint: 'Link clicable al final del texto (automático); texto recortado a 300 caracteres' },
  { key: 'tumblr', label: 'Tumblr', short: 'TB', maxSec: 600, linkHint: 'Tarjeta con el link del modelo debajo del video (automático)' },
  { key: 'mastodon', label: 'Mastodon', short: 'MA', maxSec: 600, linkHint: 'Link y hasta 5 hashtags al final del texto (automático)' },
];
// Igual que el backend: el texto de Threads es el caption sin la cabecera ni el pie de Instagram/Facebook
const CAPTION_HEADER = '🌐 stlgratis com · Premium STL';
const CAPTION_FOOTERS = ['📦 +1MM Premium STL · 🔗 link in bio', '📦 +1MM Premium STL · 🔗 link 👇'];
const captionBody = (caption) => CAPTION_FOOTERS.reduce((t, f) => t.replace(f, ''), String(caption || '').replace(CAPTION_HEADER, '')).trim();
// Redes que se muestran en la interfaz: todas, o solo una en el modo enfocado (/dashboard/reels?solo=youtube)
const VisiblePlatforms = createContext(PLATFORMS);

const FOCUS_KEY = 'reels_focus_platform';
// Sin ?solo= se muestran todas las redes (?solo=youtube enfoca una sola; ?solo=all vuelve a todas)
const DEFAULT_FOCUS = null;

// Privacidades de TikTok, con los textos que ve el usuario
const TIKTOK_PRIVACY = {
  PUBLIC_TO_EVERYONE: 'Todo el mundo',
  MUTUAL_FOLLOW_FRIENDS: 'Amigos (seguidores mutuos)',
  FOLLOWER_OF_CREATOR: 'Seguidores',
  SELF_ONLY: 'Solo yo',
  INBOX: 'Enviado a borradores',
};
// Por defecto: borradores mientras TikTok aprueba la auditoría de Direct Post; si se elige "directo", va público con los 3 checks
const TIKTOK_DEFAULT_MODE = 'inbox';
const TIKTOK_DEFAULT_OPTIONS = { mode: TIKTOK_DEFAULT_MODE, privacyLevel: 'PUBLIC_TO_EVERYONE', allowComment: true, allowDuet: true, allowStitch: true, commercial: false, yourBrand: false, brandedContent: false };

// Qué le falta a las opciones de TikTok para poder aprobar (las mismas reglas que el backend)
function tiktokOptionsProblem(o) {
  if (o?.mode === 'inbox') return null;
  if (!o?.privacyLevel) return 'Elige quién puede ver el video en TikTok';
  if (o.commercial && !o.yourBrand && !o.brandedContent) return 'Indica si el contenido comercial promociona tu marca o a un tercero';
  if (o.brandedContent && o.privacyLevel === 'SELF_ONLY') return 'El contenido de marca no puede ser privado ("Solo yo")';
  return null;
}
const TIME_OPTIONS = ['12:00', '15:00', '18:00', '19:00', '20:00', '21:00'];
const SPREAD_OPTIONS = [0, 30, 60, 90, 120];

// "17:00 – 19:00" para una hora base y un margen en minutos
function spreadRange(base, spread) {
  const [h, m] = base.split(':').map(Number);
  const fmt = (min) => { const c = Math.min(Math.max(min, 0), 1439); return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`; };
  return `${fmt(h * 60 + m - spread)} – ${fmt(h * 60 + m + spread)}`;
}
const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const weekdayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function getUploadBase() {
  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    if (origin && !origin.includes('localhost') && !origin.includes('127.0.0.1')) return `${origin}/uploads`;
  }
  return process.env.NEXT_PUBLIC_UPLOADS_BASE || 'http://localhost:3001/uploads';
}

function resolveMediaUrl(relPath) {
  if (!relPath) return '';
  if (relPath.startsWith('http') || relPath.startsWith('blob:')) return relPath;
  const clean = String(relPath).replace(/^\/+/, '').replace(/^uploads\//, '');
  return `${getUploadBase()}/${clean.split('/').map(encodeURIComponent).join('/')}`;
}

const pad = (n) => String(n).padStart(2, '0');
const dayKeyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const dayKeyFromDate = (date) => { const d = new Date(date); return dayKeyOf(d.getFullYear(), d.getMonth(), d.getDate()); };
const fmtTime = (d) => new Date(d).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
const fmtDayLong = (d) => { const x = new Date(d); return `${weekdayNames[x.getDay()]} ${x.getDate()} de ${monthNames[x.getMonth()].toLowerCase()}`; };
const fmtSize = (b) => (b ? `${(b / 1024 / 1024).toFixed(1)} MB` : '—');
const fmtDuration = (s) => (s ? `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}` : '—');
const errMsg = (e) => e?.response?.data?.error || e?.message || 'Error desconocido';
const toList = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch { return []; } })() : []);

// Estado visible de un reel: qué le falta o en qué punto está
function reelState(post) {
  if (post.publishing) return { key: 'publishing', label: 'Publicando…', icon: '⏫' };
  if (post.status === 'PUBLISHED') return { key: 'published', label: post.simulated ? 'Publicado (simulado)' : 'Publicado', icon: '✓' };
  if (post.status === 'FAILED') return { key: 'failed', label: 'Error', icon: '✕' };
  if (post.aiStatus === 'PROCESSING') return { key: 'ai', label: 'En revisión…', icon: '⏳' };
  // En modo automático no hace falta revisar textos: se generan solos antes de publicar
  if (post.aiStatus === 'NONE' && post.textMode !== 'auto') return { key: 'nometa', label: 'Sin revisar', icon: '○' };
  if (post.aiStatus === 'ERROR') return { key: 'failed', label: 'Error en la revisión', icon: '⚠' };
  if (post.scheduledAt && !post.approved && new Date(post.scheduledAt) < new Date()) return { key: 'overdue', label: 'Vencido sin aprobar', icon: '⚠' };
  if (post.approved) return { key: 'approved', label: post.scheduledAt ? 'Aprobado' : 'Aprobado · sin día', icon: '✔' };
  return { key: 'review', label: 'Por revisar', icon: '●' };
}

function videoChecks(post, platforms = PLATFORMS) {
  const checks = [];
  const { durationSec: d, width: w, height: h } = post;
  if (w && h) {
    if (Math.abs(w / h - 9 / 16) < 0.03) checks.push({ ok: true, text: `Vertical 9:16 (${w}×${h})` });
    else checks.push({ ok: false, text: `Proporción ${w}×${h}: lo ideal es 9:16` });
  }
  if (d) {
    const tooLong = platforms.filter(p => toList(post.platforms).includes(p.key) && d > p.maxSec);
    if (d < 3) checks.push({ ok: false, text: 'Dura menos de 3 s' });
    else if (tooLong.length) checks.push({ ok: false, text: `Demasiado largo para ${tooLong.map(p => p.short).join(', ')}` });
    else checks.push({ ok: true, text: `Duración ${fmtDuration(d)}` });
  }
  return checks;
}

function readVideoMeta(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { resolve({ durationSec: v.duration, width: v.videoWidth, height: v.videoHeight }); URL.revokeObjectURL(url); };
    v.onerror = () => { resolve({}); URL.revokeObjectURL(url); };
    v.src = url;
  });
}

// Video de la vista previa con controles: play/pausa, ±5 s, barra de progreso y sonido.
// Arranca en silencio porque el navegador solo permite autoplay sin sonido.
function PhoneVideo({ src }) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  };
  const skip = (secs) => {
    const v = videoRef.current;
    if (v) v.currentTime = Math.min(Math.max(0, v.currentTime + secs), v.duration || 0);
  };
  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.paused) v.play().catch(() => {});
  };

  return (
    <>
      <video ref={videoRef} src={src} autoPlay muted loop playsInline onClick={togglePlay}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} />
      <button type="button" className="rl-sound-btn" title={muted ? 'Activar sonido' : 'Silenciar'} onClick={toggleMute}>{muted ? '🔇' : '🔊'}</button>
      <div className={`rl-player-center ${playing ? '' : 'paused'}`}>
        <button type="button" title="Atrasar 5 s" onClick={() => skip(-5)}>⏪<small>5</small></button>
        <button type="button" className="main" title={playing ? 'Pausar' : 'Reproducir'} onClick={togglePlay}>{playing ? '❚❚' : '▶'}</button>
        <button type="button" title="Adelantar 5 s" onClick={() => skip(5)}>⏩<small>5</small></button>
      </div>
      <div className="rl-player-bar">
        <input type="range" min={0} max={duration || 0} step={0.05} value={Math.min(time, duration || 0)} aria-label="Posición del video"
          onChange={(e) => { if (videoRef.current) videoRef.current.currentTime = Number(e.target.value); }}
          style={{ '--pct': `${duration ? (time / duration) * 100 : 0}%` }} />
        <span>{time ? fmtDuration(time) : '0:00'} / {fmtDuration(duration)}</span>
      </div>
    </>
  );
}

// Maqueta de móvil con el aspecto de Reels / Shorts
function PhonePreview({ videoUrl, platform, caption, hashtags, title }) {
  const firstLine = (caption || '').split('\n')[0];
  const handle = platform === 'facebook' ? 'Stlgratis' : platform === 'youtube' ? '@stlhub' : platform === 'tiktok' ? '@stlhub' : 'stlhub_';
  return (
    <div className={`rl-phone pf-${platform}`}>
      {videoUrl ? <PhoneVideo key={videoUrl} src={videoUrl} /> : <div className="rl-phone-empty">Sin video</div>}
      <div className="rl-phone-top"><span>{platform === 'youtube' ? 'Shorts' : platform === 'tiktok' ? 'Para ti' : 'Reels'}</span></div>
      <div className="rl-phone-actions">
        <span>♥<small>{platform === 'youtube' ? 'Me gusta' : '1,2 mil'}</small></span>
        <span>💬<small>48</small></span>
        <span>➤<small>Compartir</small></span>
      </div>
      <div className="rl-phone-bottom">
        <div className="rl-phone-user"><b className="rl-avatar" />{handle}<em>Seguir</em></div>
        {platform === 'youtube' ? (
          <p className="rl-phone-caption">{title || 'Título del Short'}</p>
        ) : (
          <p className="rl-phone-caption">
            {firstLine || 'Aquí aparecerá la primera línea del caption'}
            {(caption || '').length > firstLine.length || hashtags?.length ? <span className="rl-more"> … más</span> : null}
          </p>
        )}
        {platform !== 'youtube' && hashtags?.length > 0 && <p className="rl-phone-tags">{hashtags.map(h => `#${h}`).join(' ')}</p>}
        <div className="rl-phone-audio">♫ Audio original · stlhub_</div>
      </div>
    </div>
  );
}

function PlatformBadges({ list }) {
  const visible = useContext(VisiblePlatforms);
  return (
    <span className="rl-platform-badges">
      {visible.filter(p => toList(list).includes(p.key)).map(p => <PlatformIcon key={p.key} platform={p.key} title={p.label} />)}
    </span>
  );
}

const postToForm = (post) => ({
  caption: post.caption || '', facebookCaption: post.facebookCaption || '', title: post.title || '',
  youtubeDescription: post.youtubeDescription || '', tiktokCaption: post.tiktokCaption || '',
  pinterestTitle: post.pinterestTitle || '', pinterestDescription: post.pinterestDescription || '',
  youtubeChannels: Array.isArray(post.youtubeChannels) ? post.youtubeChannels : null, // null = todos los canales conectados
  facebookPages: Array.isArray(post.facebookPages) ? post.facebookPages : null, // null = todas las Páginas asignadas
  instagramAccounts: Array.isArray(post.instagramAccounts) ? post.instagramAccounts : null, // null = todas las cuentas vinculadas
  instagramVariants: post.instagramVariants && typeof post.instagramVariants === 'object' ? post.instagramVariants : {},
  facebookVariants: post.facebookVariants && typeof post.facebookVariants === 'object' ? post.facebookVariants : {},
  youtubeVariants: post.youtubeVariants && typeof post.youtubeVariants === 'object' ? post.youtubeVariants : {},
  tiktokOptions: { ...TIKTOK_DEFAULT_OPTIONS, ...(post.tiktokOptions && typeof post.tiktokOptions === 'object' ? post.tiktokOptions : {}) },
  hashtags: toList(post.hashtags), platforms: toList(post.platforms).filter(p => p !== 'tiktok'),
  ...(post.trendInfo?.plan && { hybrid:!!post.trendInfo.plan.hybrid }),
  time: post.trendInfo?.plan?.time || (post.scheduledAt ? fmtTime(post.scheduledAt) : ''), assetId: post.assetId ? String(post.assetId) : '',
});

// Una tarjeta nunca abre el MP4. Solo los reproductores del día y el editor lo necesitan.
const ReelTile = React.memo(function ReelTile({ post }) {
  const src = resolveMediaUrl(post.trendInfo?.plan?.cover || post.previewImage);
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return <span className="rl-poster rl-poster-empty" aria-hidden="true">▶</span>;
  return <img className="rl-poster" alt="" loading="lazy" decoding="async" draggable={false}
    src={src} onError={() => setFailed(src)} />;
});

const TRAY_PAGE_SIZE = 24;

// Un original comparte MP4 entre destinos. No agrupar por modelo ni por nombre de archivo.
function groupVideos(posts) {
  const groups = new Map();
  for (const p of posts) {
    const key = p.trendInfo?.plan && p.videoPath ? p.videoPath : p.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  return [...groups.values()];
}

const videoCount = (n, en) => n + (en ? (n === 1 ? ' video' : ' videos') : (n === 1 ? ' vídeo' : ' vídeos'));
const postCount = (n, en) => n + (en ? (n === 1 ? ' post' : ' posts') : (n === 1 ? ' publicación' : ' publicaciones'));
const videoName = p => (p.assetTitle || p.subject || p.title || p.originalName || '#' + p.assetId).replace(/^STL\s*-\s*/i, '');

function DailyAgenda({ month, postsByDay, today, en, open }) {
  const [page, setPage] = useState(0);
  const dates = Object.keys(postsByDay).map(Number).filter(day => postsByDay[day].length &&
    (month !== today.slice(0,7) || day >= Number(today.slice(-2)))).sort((a,b) => a - b);
  const last = Math.max(0, Math.ceil(dates.length / 4) - 1);
  const current = Math.min(page, last);
  const clock = new Intl.DateTimeFormat('es-CO', { timeZone:'America/Bogota', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  const weekday = new Intl.DateTimeFormat(en ? 'en' : 'es-CO', { weekday:'short', timeZone:'UTC' });
  if (!dates.length) return null;
  return (
    <nav className="rl-agenda" aria-label={en ? 'Daily schedule' : 'Agenda por día'}>
      <div className="rl-agenda-label">
        <strong>{en ? 'Schedule' : 'Agenda'}</strong>
        <small>Bogotá</small>
        {last > 0 && <div>
          <button type="button" disabled={!current} onClick={() => setPage(current-1)} aria-label={en ? 'Previous days' : 'Días anteriores'}>‹</button>
          <button type="button" disabled={current === last} onClick={() => setPage(current+1)} aria-label={en ? 'Next days' : 'Días siguientes'}>›</button>
        </div>}
      </div>
      <div className="rl-agenda-days" aria-live="polite">
        {dates.slice(current*4,current*4+4).map(day => {
          const key = month + '-' + pad(day);
          const dateLabel = key === today ? (en ? 'Today' : 'Hoy') : weekday.format(new Date(key + 'T12:00:00Z'));
          const posts = [...postsByDay[day]].sort((a,b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
          const ready = posts.filter(p => p.approved && p.status === 'PENDING');
          const videos = groupVideos([...ready, ...posts.filter(p => !p.approved || p.status !== 'PENDING')]);
          const published = posts.filter(p => p.status === 'PUBLISHED').length;
          const failed = posts.filter(p => p.status === 'FAILED').length;
          const review = posts.length - ready.length - published - failed;
          const times = [...new Set(ready.map(p => clock.format(new Date(p.scheduledAt))))];
          const range = times.length > 1 ? times[0] + '–' + times.at(-1) : times[0];
          const target = ready[0] || posts.find(p => p.status !== 'PUBLISHED') || posts[0];
          return <button type="button" className="rl-agenda-day" key={key} aria-haspopup="dialog"
            title={videos.map(([p]) => videoName(p)).join(' · ')}
            onClick={() => open(day, target.trendInfo?.plan?.platform || 'classic')}>
            <span className="rl-agenda-covers" aria-hidden="true">
              {videos.slice(0,3).map(group => <ReelTile key={group[0].id} post={group.find(p => p.trendInfo?.plan?.cover) || group[0]} />)}
            </span>
            <span className="rl-agenda-info">
              <span><strong>{dateLabel} {day}</strong> · {videoCount(videos.length,en)}</span>
              {range && <time>{range}</time>}
              <small>
                {!!ready.length && <b>{ready.length} {en ? 'approved' : ready.length === 1 ? 'aprobada' : 'aprobadas'}</b>}
                {!!published && <span>{published} {en ? 'posted' : published === 1 ? 'publicada' : 'publicadas'}</span>}
                {!!review && <span>{review} {en ? 'to review' : 'por revisar'}</span>}
                {!!failed && <em>{failed} {en ? 'failed' : 'con error'}</em>}
              </small>
            </span>
          </button>;
        })}
      </div>
    </nav>
  );
}

function ReelClose({ label, onClose }) {
  return (
    <button type="button" className="rl-modal-close" aria-label={label} title={label} onClick={onClose}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M6 6L18 18M18 6L6 18" />
      </svg>
    </button>
  );
}

function DayPlayer({ posts, en }) {
  const [failed, setFailed] = useState(false);
  const preferred = posts.find(p => p.trendInfo?.plan?.cover);
  const cover = preferred?.trendInfo.plan.cover || posts[0].previewImage;
  const post = posts[0];
  return (
    <div className="rl-screen">
      {failed ? <span role="alert">{en ? 'Could not load this video.' : 'No se pudo cargar el vídeo.'}</span> :
        <video controls playsInline preload="none" aria-label={videoName(post)}
          poster={cover ? resolveMediaUrl(cover) : undefined} src={resolveMediaUrl(post.videoPath)}
          onError={() => setFailed(true)} />}
    </div>
  );
}

function DayViewer({ date, posts, connection, en, close, edit, unassign, filter, resetFilter, tab, setTab }) {
  const ref = useRef(null);
  const labels = connectionLabels(connection);
  const groups = groupVideos(posts);
  const networks = PLATFORMS.filter(network => posts.some(p => p.trendInfo?.plan?.platform === network.key));
  if (posts.some(p => !p.trendInfo?.plan)) networks.push({ key:'classic', label:en ? 'Classic' : 'Clásicos' });
  const active = networks.find(n => n.key === tab)?.key || networks[0]?.key;
  // Ordenar por la hora de cada red y conservar el orden de importación en los empates.
  const visibleGroups = groups.map(group => group.filter(p => (p.trendInfo?.plan?.platform || 'classic') === active))
    .filter(group => group.length)
    .sort(([a], [b]) => new Date(a.scheduledAt) - new Date(b.scheduledAt) || a.id - b.id);
  const navigate = e => {
    const keys = ['ArrowRight','ArrowLeft','Home','End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const index = networks.findIndex(n => n.key === active);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? networks.length - 1 :
      (index + (e.key === 'ArrowLeft' ? -1 : 1) + networks.length) % networks.length;
    setTab(networks[next].key);
    e.currentTarget.children[next].focus();
  };
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current.querySelector('[aria-selected=true]')?.scrollIntoView({ block:'nearest', inline:'nearest' });
  }, [active]);
  const pauseOthers = e => {
    for (const player of ref.current.querySelectorAll('video')) {
      if (player !== e.target) player.pause();
    }
  };
  return (
    <dialog ref={ref} className="rl-viewer" aria-labelledby="rl-viewer-title" onCancel={close}
      onClick={e => { if (e.target === ref.current) close(); }}>
      <div className="rl-viewer-head">
        <div>
          <h2 id="rl-viewer-title">{date.toLocaleDateString(en ? 'en-US' : 'es-CO', { weekday:'long', day:'numeric', month:'long' })}</h2>
          <span>{videoCount(groups.length,en)} · {postCount(posts.length,en)} · {en ? 'Bogotá time' : 'Hora de Bogotá'}</span>
        </div>
        {filter && <button type="button" className="rl-show-all" onClick={() => { setTab(active); resetFilter(); }}>
          {en ? 'Show all accounts' : 'Ver todas las cuentas'}</button>}
        <ReelClose label={en ? 'Close preview' : 'Cerrar vista previa'} onClose={close} />
      </div>
      <div className="rl-viewer-tabs" role="tablist" aria-label={en ? 'Social networks' : 'Redes sociales'} onKeyDown={navigate}>
        {networks.map(n => <button type="button" role="tab" key={n.key} id={'rl-network-' + n.key}
          tabIndex={active === n.key ? 0 : -1} aria-selected={active === n.key} aria-controls="rl-day-videos"
          onClick={() => setTab(n.key)}>
          {n.key !== 'classic' && <span aria-hidden><PlatformIcon platform={n.key} /></span>}
          {n.label.replace(/ (Reels|Shorts)$/, '')}
        </button>)}
      </div>
      <div className="rl-viewer-grid" role="tabpanel" id="rl-day-videos" aria-labelledby={'rl-network-' + active}
        key={active} onPlayCapture={pauseOthers}>
        {visibleGroups.map(group => {
          const p = group[0];
          return (
            <article key={p.id}>
              <DayPlayer posts={group} en={en} />
              <h3>{videoName(p)}</h3>
              <small>{p.assetId && '#' + p.assetId + ' · '}{fmtDuration(p.durationSec)} · {p.language?.toUpperCase()}</small>
              <div className="rl-viewer-posts">
                {group.map(item => {
                  const plan = item.trendInfo?.plan;
                  const label = plan && labels.get(JSON.stringify([plan.platform,plan.accountId]))?.label;
                  const platform = PLATFORMS.find(x => x.key === plan?.platform);
                  const state = reelState(item);
                  const status = en ? ({ review:'To review', published:'Published', approved:'Approved', overdue:'Overdue', failed:'Error', publishing:'Publishing', ai:'Processing', nometa:'Unchecked' })[state.key] : state.label;
                  return (
                    <div key={item.id}>
                      <button type="button" onClick={() => edit(item.id)}
                        title={en ? 'View post details' : 'Ver detalles de la publicación'}>
                        {platform ? <PlatformIcon platform={plan.platform} title={platform.label} /> : <PlatformBadges list={item.platforms} />}
                        <span>{label || platform?.label || (en ? 'Details' : 'Detalles')}<small>{status}</small></span>
                        <time>{plan?.time || fmtTime(item.scheduledAt)}</time><b aria-hidden>›</b>
                      </button>
                      <div className="rl-viewer-actions">
                        <button type="button" onClick={() => edit(item.id)}>{en ? 'View details' : 'Ver detalles'}</button>
                        {item.status !== 'PUBLISHED' && !item.publishing && <button type="button"
                          onClick={() => { if (confirm(en ? 'Return this post to the tray?' : '¿Devolver esta publicación a la bandeja?')) unassign(item.id); }}>
                          {en ? 'To tray' : 'A bandeja'}
                        </button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </dialog>
  );
}

function PlanLabel({ post }) {
  const plan = post.trendInfo?.plan;
  if (!plan) return null;
  return <small className="rl-asset-ok">Original · {plan.platform} · {plan.accountId} · {plan.language.toUpperCase()} · {plan.day} {plan.time} Bogotá</small>;
}

export default function ReelsPublisher() {
  const { lang } = useI18n();
  const en = lang === 'en';
  const originalInput = useRef(null);
  const http = useRef(new HttpService()).current;
  const [currentDate, setCurrentDate] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate());
  const [viewingDay, setViewingDay] = useState(false);
  const [networkTab, setNetworkTab] = useState('youtube');
  const [tray, setTray] = useState([]);
  const [calendar, setPostsByDay] = useState({});
  const [accountFilter, setAccountFilter] = useState('');
  const [reserving, setReserving] = useState(false);
  const reviewInput = useRef(null);
  const [reviewProgress, setReviewProgress] = useState('');
  const postsByDay = React.useMemo(() => accountFilter ? Object.fromEntries(Object.entries(calendar).map(([d, posts]) =>
    [d, posts.filter(p => belongsTo(p, accountFilter))])) : calendar, [calendar, accountFilter]);
  const [stats, setStats] = useState({});
  const [settings, setSettings] = useState({ defaultTime: '18:00', language: 'es' });
  const [connection, setConnection] = useState(null);
  const ytConnected = !!connection?.youtube?.connected;
  const ttConnected = !!connection?.tiktok?.connected;
  const thConnected = !!connection?.threads?.connected;
  const bsConnected = !!connection?.bluesky?.connected;
  const tbConnected = !!connection?.tumblr?.connected;
  const mdConnected = !!connection?.mastodon?.connected;
  // Pinterest se conecta en Publicaciones → Pinterest (la misma cuenta de los pines automáticos)
  const pnConnected = !!connection?.pinterest?.connected;
  // Modo enfocado: ?solo=youtube muestra solo esa red (se recuerda en la pestaña; ?solo=all vuelve a todas)
  const [focus, setFocus] = useState(DEFAULT_FOCUS);
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const solo = params.get('solo');
      if (solo !== null) {
        sessionStorage.setItem(FOCUS_KEY, PLATFORMS.some(p => p.key === solo) ? solo : 'all');
        params.delete('solo');
        window.history.replaceState(null, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
      }
      const saved = sessionStorage.getItem(FOCUS_KEY) || DEFAULT_FOCUS;
      setFocus(PLATFORMS.some(p => p.key === saved) ? saved : null);
    } catch { setFocus(DEFAULT_FOCUS); }
  }, []);
  const visible = focus ? PLATFORMS.filter(p => p.key === focus) : PLATFORMS;
  const isVisible = (key) => visible.some(p => p.key === key);
  const [uploading, setUploading] = useState(null); // null | { count, done, pct }
  const [dragOver, setDragOver] = useState(null); // 'tray' | dayNumber
  const [toast, setToast] = useState(null);
  const [editorId, setEditorId] = useState(null);
  const fileInputRef = useRef(null);
  const today = new Date();

  const showToast = (text, kind = 'ok') => { setToast({ text, kind }); setTimeout(() => setToast(null), 3500); };

  // ---------- Datos ----------
  const fetchTray = useCallback(() => http.getData('/reels/tray').then(r => setTray(r.data?.posts || [])).catch(() => {}), [http]);
  const fetchMonth = useCallback(() => http.getData(`/reels/month?year=${currentDate.getFullYear()}&month=${currentDate.getMonth()}`)
    .then(r => setPostsByDay(r.data?.postsByDay || {})).catch(() => setPostsByDay({})), [currentDate, http]);
  const fetchConnection = useCallback(() => http.getData('/reels/connection-status').then(r => { setConnection(r.data); return r.data; }).catch(() => null), [http]);
  const fetchStats = useCallback(() => http.getData('/reels/stats').then(r => r.data && setStats(r.data)).catch(() => {}), [http]);
  const refreshAll = useCallback(() => Promise.all([fetchTray(), fetchMonth(), fetchStats()]), [fetchTray, fetchMonth, fetchStats]);

  useEffect(() => {
    fetchTray(); fetchStats();
    http.getData('/reels/settings').then(r => r.data && setSettings(r.data)).catch(() => {});
    fetchConnection();
  }, [fetchTray, fetchStats, fetchConnection, http]);
  useEffect(() => { fetchMonth(); }, [fetchMonth]);
  // Las cuentas se conectan en la barra común de Publicaciones: al cambiar, se toma su estado nuevo
  useEffect(() => {
    const onChanged = (e) => (e.detail ? setConnection(e.detail) : fetchConnection());
    window.addEventListener(CONNECTIONS_EVENT, onChanged);
    return () => window.removeEventListener(CONNECTIONS_EVENT, onChanged);
  }, [fetchConnection]);

  // Mientras la IA trabaja en algún reel, refrescar cada 3 s
  const filteredTray = React.useMemo(() => tray.filter(p => belongsTo(p,accountFilter)), [tray, accountFilter]);
  const allPosts = React.useMemo(() => [...filteredTray, ...Object.values(postsByDay).flat()], [filteredTray, postsByDay]);
  // La paginación solo limita las tarjetas visibles. Las reservas siguen usando toda la bandeja.
  const [trayPage, setTrayPage] = useState(0);
  const trayPages = Math.ceil(filteredTray.length / TRAY_PAGE_SIZE);
  const page = Math.max(0, Math.min(trayPage, trayPages - 1));
  useEffect(() => { setTrayPage(0); }, [accountFilter]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) { fetchMonth(); fetchStats(); fetchTray(); }
    }, 60000);
    return () => clearInterval(timer);
  }, [fetchMonth,fetchStats,fetchTray]);
  const anyProcessing = allPosts.some(p => p.aiStatus === 'PROCESSING' || p.publishing);
  useEffect(() => {
    if (!anyProcessing) return;
    const t = setInterval(() => { fetchTray(); fetchMonth(); }, 3000);
    return () => { clearInterval(t); fetchStats(); };
  }, [anyProcessing, fetchTray, fetchMonth, fetchStats]);

  // ---------- Subida ----------
  // Se sube UN video por petición: Cloudflare corta cualquier petición que tarde más de ~100 s, y una tanda de
  // varios videos no cabía en ese tiempo con una conexión normal (se cortaba a medias con un 400).
  // Si un video falla se reintenta una vez y se sigue con los demás; al final se avisa de los que no entraron.
  const MAX_UPLOAD_FILES = 200;
  const uploadFiles = async (fileList, original = false) => {
    const json = [...(fileList || [])].filter(f => /\.json$/i.test(f.name));
    if (json.length) original = true;
    const files = [...(fileList || [])].filter(f => /^video\/(mp4|quicktime)$/.test(f.type));
    if (!files.length) return showToast('Solo se aceptan videos MP4 o MOV', 'err');
    if (files.length > MAX_UPLOAD_FILES) return showToast(`Máximo ${MAX_UPLOAD_FILES} videos por subida`, 'err');
    const plans = new Map();
    const covers = new Map([...fileList].filter(f => /\.(png|jpe?g)$/i.test(f.name)).map(f => [f.name,f]));
    if (original) {
      try {
        if (json.length !== 1) throw new Error();
        const manifest = JSON.parse(await json[0].text());
        for (const item of manifest) {
          if (item.thumbnail && (!covers.has(item.thumbnail) || covers.get(item.thumbnail).size > 5242880)) throw new Error();
          plans.set(item.file, item);
        }
        if (new Set(manifest.map(i => i.thumbnail).filter(Boolean)).size !== covers.size ||
          files.length + 1 + covers.size !== fileList.length) throw new Error();
        if (!Array.isArray(manifest) || plans.size !== manifest.length || plans.size !== files.length ||
          new Set(files.map(file => file.name)).size !== files.length || files.some(file => !plans.has(file.name))) throw new Error();
      } catch {
        return showToast(en ? 'Check JSON, MP4 and named JPG/PNG covers (max 5 MB).' : 'Revisa el JSON, los MP4 y sus portadas JPG/PNG (máx. 5 MB). Los nombres deben coincidir.', 'err');
      }
    }
    let created = 0;
    const totalBytes = files.reduce((n, f) => n + f.size, 0) || 1;
    let sentBytes = 0;
    let uploaded = 0;
    const failed = [];
    setUploading({ count: files.length, pct: 0 });
    try {
      for (const file of files) {
        const send = async () => {
          const form = new FormData();
          form.append('videos', file);
          form.append('meta', JSON.stringify([await readVideoMeta(file)]));
          if (original) {
            const plan = plans.get(file.name);
            form.append('manifest', JSON.stringify(plan));
            if (plan.thumbnail) form.append('thumbnail', covers.get(plan.thumbnail));
          }
          else if (focus) form.append('platforms', JSON.stringify([focus]));
          const response = await http.postFormData(original ? '/reels/originals' : '/reels/upload', form, {
            timeout: 0,
            onUploadProgress: (e) => setUploading({ count: files.length, done: uploaded, pct: Math.min(99, Math.round(((sentBytes + (e.loaded || 0)) / totalBytes) * 100)) }),
          });
          if (original) created += response.data.created;
        };
        try {
          try { await send(); } catch (error) {
            if (error.response?.status < 500) throw error;
            await send();
          }
          uploaded += 1;
          if (uploaded % 5 === 0) refreshAll();
        } catch (e) {
          failed.push(`${file.name} (${errMsg(e)})`);
        }
        sentBytes += file.size;
      }
      refreshAll();
      if (failed.length) {
        showToast(`${uploaded} de ${files.length} subidos. No entraron ${failed.length}: ${failed.slice(0, 3).join(', ')}${failed.length > 3 ? '…' : ''}`, 'err');
      } else if (original) {
        showToast(videoCount(files.length,en) + ' · ' + created + (en ? ' new drafts. Nothing scheduled.' : ' borradores nuevos. Sin programar.'));
      } else {
        showToast(`${files.length} ${files.length === 1 ? 'video subido' : 'videos subidos'}. Los textos se generan solos antes de publicar (o pulsa "Generar Metadatos" en los manuales)`);
      }
    } catch (e) { showToast('Error subiendo: ' + errMsg(e), 'err'); }
    finally { setUploading(null); }
  };

  // ---------- Arrastrar y soltar ----------
  const onDragStartPost = (e, post) => {
    e.dataTransfer.setData('text/reel-id', String(post.id));
    e.dataTransfer.effectAllowed = 'move';
  };
  const isFileDrag = (e) => [...(e.dataTransfer?.types || [])].includes('Files');

  const assign = async (postId, day) => {
    try {
      await http.postData(`/reels/${postId}/assign`, { day });
      await refreshAll();
    } catch (e) { showToast(errMsg(e), 'err'); }
  };

  const onDropTray = (e) => {
    e.preventDefault();
    setDragOver(null);
    if (isFileDrag(e)) return uploadFiles(e.dataTransfer.files);
    const id = e.dataTransfer.getData('text/reel-id');
    if (id) assign(id, null);
  };

  const onDropDay = (e, day) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData('text/reel-id');
    if (!id) return;
    setSelectedDay(day);
    assign(id, dayKeyOf(currentDate.getFullYear(), currentDate.getMonth(), day));
  };

  const autoFill = async () => {
    try {
      const res = await http.postData('/reels/auto-fill');
      showToast(res.data.assigned ? `${res.data.assigned} ${res.data.assigned === 1 ? 'reel colocado' : 'reels colocados'} en los próximos días libres` : 'No hay reels en la bandeja');
      refreshAll();
    } catch (e) { showToast(errMsg(e), 'err'); }
  };

  const deletePost = async (e, post) => {
    e.stopPropagation();
    if (!confirm(`¿Eliminar "${post.subject || post.originalName}" y su video?`)) return;
    try {
      await http.deleteData('/reels', post.id);
      if (editorId === post.id) setEditorId(null);
      showToast('Reel eliminado');
      refreshAll();
    } catch (err) { showToast(errMsg(err), 'err'); }
  };

  const [generating, setGenerating] = useState(false);
  const generateMetadata = async () => {
    setGenerating(true);
    try {
      const res = await http.postData('/reels/ai-generate', {});
      showToast(res.data.queued ? `Revisando ${res.data.queued} ${res.data.queued === 1 ? 'reel' : 'reels'}…` : 'Todos los reels ya están revisados');
      await refreshAll();
    } catch (e) { showToast(errMsg(e), 'err'); }
    finally { setGenerating(false); }
  };

  // Textos propios de los canales de YouTube extra para los reels que aún no los tienen
  const [variantsPending, setVariantsPending] = useState(0);
  const fetchVariantsPending = useCallback(() => http.getData('/reels/youtube-variants').then(r => setVariantsPending(r.data?.pending || 0)).catch(() => {}), [http]);
  // También cuenta los reels con Pinterest sin sus textos propios
  useEffect(() => { fetchVariantsPending(); }, [connection, tray, postsByDay, fetchVariantsPending]);
  const [generatingVariants, setGeneratingVariants] = useState(false);
  const generateVariants = async () => {
    setGeneratingVariants(true);
    try {
      const res = await http.postData('/reels/youtube-variants', {});
      showToast(res.data.running ? 'Ya se están generando, espera un momento'
        : res.data.queued ? `Generando textos de los otros canales para ${res.data.queued} ${res.data.queued === 1 ? 'reel' : 'reels'}… tardará unos minutos`
          : 'Todos los reels ya tienen sus textos por canal');
      setVariantsPending(0);
    } catch (e) { showToast(errMsg(e), 'err'); }
    finally { setGeneratingVariants(false); }
  };

  // Reels sin publicar que aún no tienen Pinterest marcado (los de antes de añadir Pinterest)
  const [pinterestPending, setPinterestPending] = useState(0);
  const fetchPinterestPending = useCallback(() => http.getData('/reels/missing-platform/pinterest').then(r => setPinterestPending(r.data?.pending || 0)).catch(() => {}), [http]);
  useEffect(() => { fetchPinterestPending(); }, [tray, postsByDay, fetchPinterestPending]);
  const [addingPinterest, setAddingPinterest] = useState(false);
  const addPinterestToPending = async () => {
    if (!confirm(`¿Añadir Pinterest a los ${pinterestPending} reels que aún no han salido? Se publicarán también como pin de video a su hora.`)) return;
    setAddingPinterest(true);
    try {
      const res = await http.postData('/reels/missing-platform/pinterest', {});
      showToast(`📌 Pinterest añadido a ${res.data.added} ${res.data.added === 1 ? 'reel' : 'reels'}`);
      setPinterestPending(0);
      refreshAll();
    } catch (e) { showToast(errMsg(e), 'err'); }
    finally { setAddingPinterest(false); }
  };

  const saveSetting = async (patch) => {
    try {
      const res = await http.putData('/reels', 'settings', patch);
      setSettings(res.data);
      showToast('Ajuste guardado');
    } catch (e) { showToast(errMsg(e), 'err'); }
  };

  // ---------- Calendario ----------
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = (currentDate.getDay() + 6) % 7;
  const days = [...Array(firstDayOfMonth).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const isCurrentMonth = currentDate.getMonth() === today.getMonth() && currentDate.getFullYear() === today.getFullYear();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const isDayPast = (day) => new Date(currentDate.getFullYear(), currentDate.getMonth(), day) < startOfToday;
  const goToMonth = (offset) => {
    const next = new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1);
    setCurrentDate(next);
    setSelectedDay(d => Math.min(d || 1, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
  };
  const goToday = () => { setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDay(today.getDate()); };

  const selectedPosts = postsByDay[selectedDay] || [];
  const selectedVideos = groupVideos(selectedPosts);
  const pendingOriginals = allPosts.filter(p => p.trendInfo?.plan && !p.approved && p.status === 'PENDING');
  const month = dayKeyOf(currentDate.getFullYear(), currentDate.getMonth(), 1).slice(0,7);
  const monthDrafts = tray.filter(p => p.status === 'PENDING' && !p.approved && !p.publishing &&
    p.trendInfo?.plan?.day?.startsWith(month) && belongsTo(p, accountFilter));
  const reserve = async () => {
    const count = monthDrafts.length;
    const destinations = new Set(monthDrafts.map(p => p.trendInfo.plan.platform + ' · ' + p.trendInfo.plan.accountId));
    const question = en ? 'Reserve dates without approving or publishing?' : '¿Reservar las fechas sin aprobar ni publicar?';
    if (!count || !confirm([question, month + ' · ' + count + ' · Bogotá', ...destinations].join('\n'))) return;
    setReserving(true);
    try {
      const items = monthDrafts.map(({id,updatedAt}) => ({id,updatedAt}));
      const r = await http.postData('/reels/originals/calendar', { items });
      showToast((en ? 'Dates reserved, pending approval · ' : 'Fechas reservadas, pendientes de aprobación · ') + r.data.scheduled);
    } catch (e) { showToast(errMsg(e),'err'); }
    finally { await refreshAll(); setReserving(false); }
  };
  const updateCopy = async file => {
    if (!file || reviewProgress) return;
    let done = 0;
    setReviewProgress(en ? 'Checking…' : 'Comprobando…');
    try {
      const doc = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
      const monthUrl = '/reels/month?year=' + currentDate.getFullYear() + '&month=' + currentDate.getMonth();
      const getReview = async () => {
        const r = await http.getData(monthUrl);
        return textReview(doc, Object.values(r.data.postsByDay).flat().filter(p => belongsTo(p,accountFilter)), en);
      };
      const { question } = await getReview();
      if (!confirm(question)) return;
      const { edits } = await getReview();
      for (const edit of edits) {
        setReviewProgress((done + 1) + ' / ' + edits.length);
        const res = await http.putData('/reels', edit.id, edit.data);
        const saved = res.data.post;
        if (saved?.id !== edit.id || Object.entries(edit.data).some(([k,v]) => JSON.stringify(saved[k]) !== JSON.stringify(v))) {
          throw new Error((en ? 'Check destination #' : 'Verifica el destino #') + edit.id);
        }
        done++;
      }
      showToast((en ? 'Updated destinations · ' : 'Destinos actualizados · ') + done);
    } catch (e) {
      alert((en ? 'Confirmed updates · ' : 'Cambios confirmados · ') + done + '\n' + errMsg(e));
    } finally {
      await refreshAll();
      setReviewProgress('');
    }
  };
  const selectedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), selectedDay);
  const firstFutureDay = isCurrentMonth ? today.getDate() : currentDate > today ? 1 : daysInMonth + 1;
  const emptyDays = [];
  for (let d = firstFutureDay; d <= daysInMonth; d++) if (!postsByDay[d]?.length) emptyDays.push(d);
  const toReview = allPosts.filter(p => ['review', 'overdue'].includes(reelState(p).key));

  // Orden de revisión para "Aprobar y siguiente": calendario por fecha y luego bandeja
  const reviewOrder = React.useMemo(() => [
    ...Object.values(postsByDay).flat().sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)), ...filteredTray
  ].filter(p => p.status !== 'PUBLISHED'), [postsByDay, filteredTray]);
  const editorPost = allPosts.find(p => p.id === editorId) || null;

  const openNextToReview = (afterId) => {
    const idx = reviewOrder.findIndex(p => p.id === afterId);
    const next = [...reviewOrder.slice(idx + 1), ...reviewOrder.slice(0, Math.max(idx, 0))]
      .find(p => p.id !== afterId && ['review', 'overdue'].includes(reelState(p).key));
    setEditorId(next ? next.id : null);
    if (!next) showToast('No quedan reels por revisar 🎉');
  };

  return (
    <VisiblePlatforms.Provider value={visible}>
    <div className="pinterest-calendar-container reels-publisher">
      {/* CABECERA */}
      <div className="calendar-header">
        <div className="month-navigation">
          <button onClick={() => goToMonth(-1)} className="nav-btn">←</button>
          <h3>{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h3>
          <button onClick={() => goToMonth(1)} className="nav-btn">→</button>
          {!isCurrentMonth && <button onClick={goToday} className="pr-btn ghost pr-today-btn">Hoy</button>}
        </div>
        <div className="calendar-stats">
          <span className="stat published">✅ {stats.published ?? 0} Publicados</span>
          <span className="stat pending">✔ {stats.scheduled ?? 0} {stats.scheduled === 1 ? 'Aprobado' : 'Aprobados'}</span>
          <span className="stat rl-stat-review">● {postCount(stats.pendingReview ?? 0, en)} {en ? 'to review' : 'por revisar'}</span>
          <span className="stat rl-stat-cover" title="Días seguidos con reel desde hoy">📆 {stats.coveredDays ?? 0} {stats.coveredDays === 1 ? 'día cubierto' : 'días cubiertos'}</span>
        </div>
        <ChannelStrip stats={stats} connection={connection} posts={[...tray,...Object.values(calendar).flat()]}
          selected={accountFilter} select={setAccountFilter} en={en} />
      </div>

      <DailyAgenda key={month + accountFilter} month={month} postsByDay={postsByDay} en={en}
        today={stats.today || dayKeyFromDate(today)}
        open={(day,tab) => { setSelectedDay(day); setNetworkTab(tab); setViewingDay(true); }} />
      <div className="main-layout pr-main-layout rl-layout">
        {/* BANDEJA */}
        <aside className={`rl-tray ${dragOver === 'tray' ? 'drag-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver('tray'); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(null); }}
          onDrop={onDropTray}>
          <div className="rl-tray-head">
            <div>
              <span className="pr-side-eyebrow">Bandeja</span>
              <h4>{videoCount(groupVideos(filteredTray).length,en)} {en ? 'without a date' : 'sin día'}</h4>
              {!!filteredTray.length && <small>{postCount(filteredTray.length,en)}</small>}
            </div>
          </div>

          <input ref={originalInput} type="file" accept=".json,.mp4,.jpg,.jpeg,.png" multiple hidden onChange={(e) => { uploadFiles([...e.target.files], true); e.target.value = ''; }} />
          <button type="button" className="pr-btn primary" disabled={!!uploading} onClick={() => originalInput.current?.click()}>
            {en ? 'Import originals · JSON + MP4' : 'Importar originales · JSON + MP4'}
          </button>
          <small className="pr-muted">{en ? 'One draft per account. Exact time in Bogotá. Excluded from compilations.' : 'Un borrador por cuenta. Hora de Bogotá. Excluido de recopilaciones.'}</small>

          <button type="button" className="pr-btn ghost" disabled={!!uploading || reserving || !monthDrafts.length} onClick={reserve}>
            {reserving ? (en ? 'Reserving…' : 'Reservando…') : (en ? 'Reserve dates' : 'Reservar fechas') + ' · ' + month + ' (' + monthDrafts.length + ')'}
          </button>
          <small className="pr-muted">{en ? 'All matching drafts for this month. Approval stays off.' : 'Todos los originales del mes y la cuenta elegida. Quedan por aprobar.'}</small>
          <input ref={reviewInput} type="file" accept=".json" hidden onChange={e => { updateCopy(e.target.files[0]); e.target.value = ''; }} />
          <button type="button" className="pr-btn ghost" disabled={!!uploading || reserving || !!reviewProgress || !pendingOriginals.some(p => p.scheduledAt)} onClick={() => reviewInput.current?.click()}>
            {reviewProgress || (en ? 'Update texts · JSON' : 'Actualizar textos · JSON')}
          </button>
          <button type="button" className="rl-upload" onClick={() => fileInputRef.current?.click()} disabled={!!uploading}>
            <input ref={fileInputRef} type="file" accept="video/mp4,video/quicktime" multiple hidden onChange={(e) => { uploadFiles(e.target.files); e.target.value = ''; }} />
            {uploading ? (
              <div className="rl-progress"><i style={{ width: `${uploading.pct}%` }} /><small>Subiendo {uploading.count > 1 ? `${uploading.done || 0} de ${uploading.count} videos` : '1 video'} · {uploading.pct}%</small></div>
            ) : (
              <><b>{en ? 'Standard upload · variants' : 'Carga clásica · con variantes'}</b><span>el nombre empieza por el ID del asset: «11848 squall.mp4»</span></>
            )}
          </button>

          {(stats.noMetadata > 0 || anyProcessing) && (
            <button type="button" className="pr-btn rl-ai-generate" onClick={generateMetadata} disabled={generating || anyProcessing}
              title="Revisa los reels pendientes y prepara su texto y hashtags">
              {anyProcessing ? '⏳ Generando metadatos…' : `🔍 Generar Metadatos (${stats.noMetadata})`}
            </button>
          )}
          {variantsPending > 0 && (
            <button type="button" className="pr-btn rl-ai-generate" onClick={generateVariants} disabled={generatingVariants}
              title="Genera los textos propios de cada cuenta extra y los de Pinterest (en inglés), sin tocar los demás textos">
              {generatingVariants ? '⏳ Generando…' : `🔍 Textos para otros canales y Pinterest (${variantsPending})`}
            </button>
          )}
          {pinterestPending > 0 && isVisible('pinterest') && (
            <button type="button" className="pr-btn rl-ai-generate" onClick={addPinterestToPending} disabled={addingPinterest}
              title="Marca Pinterest en los reels que aún no han salido, para que también se publiquen como pin de video">
              {addingPinterest ? '⏳ Añadiendo…' : `📌 Añadir Pinterest a los pendientes (${pinterestPending})`}
            </button>
          )}
          {tray.length > 0 && (
            <button type="button" className="pr-btn primary rl-autofill" onClick={autoFill} title={`Coloca un reel por día en los próximos días libres, a una hora distinta cada día${settings.timeSpread ? ` (${spreadRange(settings.defaultTime, settings.timeSpread)})` : ` a las ${settings.defaultTime}`}`}>
              ⚡ Rellenar días vacíos
            </button>
          )}

          {trayPages > 1 && <nav className="rl-tray-pages" aria-label={en ? 'Drafts' : 'Borradores'}>
            <button type="button" aria-label={en ? 'Previous page' : 'Página anterior'} disabled={!page} onClick={() => setTrayPage(page - 1)}>‹</button>
            <span aria-live="polite">{page + 1} / {trayPages}</span>
            <button type="button" aria-label={en ? 'Next page' : 'Página siguiente'} disabled={page + 1 >= trayPages} onClick={() => setTrayPage(page + 1)}>›</button>
          </nav>}
          <div className="rl-tray-list" key={accountFilter + ':' + page}>
            {tray.length === 0 && !uploading && <p className="pr-muted rl-tray-empty">Sube videos, genera sus metadatos y arrástralos a un día del calendario.</p>}
            {filteredTray.slice(page * TRAY_PAGE_SIZE, (page + 1) * TRAY_PAGE_SIZE).map(post => {
              const st = reelState(post);
              return (
                <div key={post.id} className={`rl-tray-card st-${st.key}`} draggable onDragStart={(e) => onDragStartPost(e, post)}
                  onClick={() => setEditorId(post.id)} title="Arrástralo a un día · clic para revisar">
                  <ReelTile post={post} />
                  <div className="rl-tray-info">
                    <span className={`rl-state st-${st.key}`}>{st.icon} {st.label}</span>
                    <b>{post.subject || post.originalName}</b>
                    <PlanLabel post={post} />
                    {post.assetTitle ? <small className="rl-asset-ok">🔗 #{post.assetId} {post.assetTitle}</small>
                      : <small className="rl-asset-none">Sin asset: el nombre no empieza por un ID</small>}
                    <small className="pr-muted">{fmtDuration(post.durationSec)} · {fmtSize(post.fileSizeB)}</small>
                  </div>
                  <button type="button" className="rl-delete-btn" title="Eliminar reel" onClick={(e) => deletePost(e, post)} onMouseDown={(e) => e.stopPropagation()}>🗑</button>
                  <span className="rl-grip" aria-hidden>⋮⋮</span>
                </div>
              );
            })}
          </div>
        </aside>

        {/* CALENDARIO */}
        <div className="calendar-grid rl-calendar">
          {!!pendingOriginals.length && <div className="rl-summary">
            <strong>{videoCount(groupVideos(pendingOriginals).length,en)}</strong>
            <span>{postCount(pendingOriginals.length,en)} {en ? 'pending approval' : 'por aprobar'}</span>
            {accountFilter && <button type="button" onClick={() => setAccountFilter('')}>{en ? 'Show all accounts' : 'Ver todas las cuentas'}</button>}
          </div>}
          <div className="pr-cal-legend">
            <span><i className="ok" />Publicado</span>
            <span><i className="pen" />Aprobado</span>
            <span><i className="rv" />Por revisar</span>
            <span><i className="err" />Error</span>
            <span><i className="gap" />Día vacío</span>
          </div>
          <div className="weekdays">
            <span>LUN</span><span>MAR</span><span>MIÉ</span><span>JUE</span><span>VIE</span><span>SÁB</span><span>DOM</span>
          </div>
          <div className="days">
            {days.map((day, index) => {
              if (!day) return <div key={`empty-${index}`} className="day empty" />;
              const dayPosts = postsByDay[day] || [];
              // El que se muestra: el pendiente si lo hay (lo que falta por hacer), si no el primero
              const post = dayPosts.find(p => p.status !== 'PUBLISHED') || dayPosts[0];
              const multiple = dayPosts.length > 1;
              const count = groupVideos(dayPosts).length;
              const viewLabel = (en ? 'View ' : 'Ver ') + videoCount(count,en);
              const openDay = () => { setSelectedDay(day); setViewingDay(true); };
              const isPast = isDayPast(day);
              const st = post ? reelState(post) : null;
              const canDrop = !isPast;
              return (
                <div key={`day-${day}`}
                  className={`day rl-day ${isCurrentMonth && day === today.getDate() ? 'today' : ''} ${selectedDay === day ? 'selected' : ''} ${isPast ? 'past' : ''} ${!post && !isPast ? 'gap' : ''} ${dragOver === day ? (canDrop ? 'drop-ok' : 'drop-no') : ''}`}
                  onClick={() => multiple ? openDay() : setSelectedDay(day)}
                  onDragOver={(e) => { if (canDrop && !isFileDrag(e)) { e.preventDefault(); setDragOver(day); } }}
                  onDragLeave={() => setDragOver(d => (d === day ? null : d))}
                  onDrop={(e) => onDropDay(e, day)}>
                  <div className="day-top">
                    <div className="day-number">{day}</div>
                    {post && <span className="rl-day-time">{multiple ? postCount(dayPosts.length,en) : post.trendInfo?.plan?.time || fmtTime(post.scheduledAt)}</span>}
                  </div>
                  {post ? (
                    <div className={`rl-day-reel st-${st.key}`} draggable={!multiple && post.status !== 'PUBLISHED' && !post.publishing} onDragStart={(e) => onDragStartPost(e, post)}
                      onClick={(e) => { e.stopPropagation(); if (multiple) openDay(); else { setSelectedDay(day); setEditorId(post.id); } }}
                      title={multiple ? viewLabel : st.label + ' · ' + videoName(post)}>
                      <ReelTile post={post} />
                      <span className="rl-day-state">{st.icon}</span>
                      {multiple ? <button type="button" className="rl-day-extra" aria-haspopup="dialog"
                        aria-label={viewLabel + ' · ' + day} onClick={e => { e.stopPropagation(); openDay(); }}>
                        <span aria-hidden>▶</span> {viewLabel}
                      </button> : <button type="button" className="rl-delete-btn" title="Eliminar reel" draggable={false}
                        onClick={(e) => deletePost(e, post)} onMouseDown={(e) => e.stopPropagation()}>🗑</button>}
                    </div>
                  ) : !isPast ? <span className="pr-gap-label">{dragOver === day ? 'Suelta aquí' : 'Vacío'}</span> : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* PANEL DEL DÍA */}
        <aside className="pr-cal-side rl-side">
          <div className="pr-autopilot rl-tip">
            <span className="pr-side-eyebrow">Ajustes</span>
            <label className="rl-setting">
              Hora base
              <select value={settings.defaultTime} onChange={(e) => saveSetting({ defaultTime: e.target.value })}>
                {[...new Set([...TIME_OPTIONS, settings.defaultTime])].sort().map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="rl-setting" title="Cada reel sale a una hora distinta dentro de este margen, para que no parezca un bot">
              Variación
              <select value={settings.timeSpread ?? 60} onChange={(e) => saveSetting({ timeSpread: Number(e.target.value) })}>
                {SPREAD_OPTIONS.map(m => <option key={m} value={m}>{m ? `± ${m >= 60 ? `${m / 60} h` : `${m} min`}` : 'Hora exacta'}</option>)}
              </select>
            </label>
            {settings.timeSpread > 0 && <p className="pr-autopilot-line">Franja: <b>{spreadRange(settings.defaultTime, settings.timeSpread)}</b>, cada día a una hora distinta.</p>}
            {ytConnected && isVisible('youtube') && (
              <label className="rl-setting" title="Hasta que Google apruebe la auditoría del proyecto, YouTube deja en privado los videos subidos por API">
                Privacidad YouTube
                <select value={settings.youtubePrivacy || 'public'} onChange={(e) => saveSetting({ youtubePrivacy: e.target.value })}>
                  <option value="private">Privado</option>
                  <option value="unlisted">No listado</option>
                  <option value="public">Público</option>
                </select>
              </label>
            )}
            <label className="rl-setting">
              Idioma de los textos
              <select value={settings.language} onChange={(e) => saveSetting({ language: e.target.value })}>
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </label>
            <p className="pr-autopilot-line">{en ? 'Originals use Bogotá time. Pinterest, Bluesky, Tumblr and Mastodon allow three separate times a day. Approval required.' : 'Originales en hora de Bogotá. Hasta tres horarios al día en Pinterest, Bluesky, Tumblr y Mastodon. Solo salen los aprobados.'}</p>
          </div>

          <div className="pr-side-head">
            <div>
              <span className="pr-side-eyebrow">{isCurrentMonth && selectedDay === today.getDate() ? 'Hoy' : isDayPast(selectedDay) ? 'Día pasado' : 'Día seleccionado'}</span>
              <h4>{fmtDayLong(selectedDate)}</h4>
            </div>
          </div>

          {selectedPosts.length > 1 ? (
            <button type="button" className="rl-day-summary" onClick={() => setViewingDay(true)} aria-haspopup="dialog">
              <span className="rl-summary-covers">
                {selectedVideos.slice(0,3).map(([p]) => <ReelTile key={p.id} post={p} />)}
              </span>
              <strong>▶ {en ? 'View' : 'Ver'} {videoCount(selectedVideos.length,en)}</strong>
              <small>{postCount(selectedPosts.length,en)} · {en ? 'By network' : 'Por red'}</small>
            </button>
          ) : selectedPosts.length === 1 ? (
            <div className="rl-side-list">
              {selectedPosts.map(selectedPost => {
                const st = reelState(selectedPost);
                return (
                  <div key={selectedPost.id} className="rl-side-reel">
                    <div className="rl-side-reel-video" onClick={() => setEditorId(selectedPost.id)}>
                      <ReelTile post={selectedPost} />
                    </div>
                    <div className="rl-side-reel-info">
                      <span className={`rl-state st-${st.key}`}>{st.icon} {st.label}</span>
                      <b>{selectedPost.subject || selectedPost.originalName}</b>
                      <PlanLabel post={selectedPost} />
                      {!selectedPost.trendInfo?.plan && <small>🕒 {fmtTime(selectedPost.scheduledAt)}</small>}
                      <PlatformBadges list={selectedPost.platforms} />
                      {selectedPost.assetTitle && <small className="rl-asset-ok">🔗 #{selectedPost.assetId} {selectedPost.assetTitle}</small>}
                    </div>
                    <div className="pr-side-actions">
                      <button type="button" className="pr-btn primary" onClick={() => setEditorId(selectedPost.id)}>
                        {selectedPost.status === 'PUBLISHED' ? 'Ver detalle' : st.key === 'approved' ? 'Ver / editar' : 'Revisar y aprobar'}
                      </button>
                      {selectedPost.status !== 'PUBLISHED' && (
                        <button type="button" className="pr-btn" onClick={() => assign(selectedPost.id, null)}>↩ Devolver a la bandeja</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rl-side-empty">
              {isDayPast(selectedDay) ? <p className="pr-muted">Este día no tuvo reel.</p> : (
                <>
                  <span>🎬</span>
                  <p>Día vacío</p>
                  <small>Arrastra aquí un video de la bandeja{tray.length ? '' : ' (primero súbelo)'}.</small>
                </>
              )}
            </div>
          )}

          {(toReview.length > 0 || emptyDays.length > 0) && (
            <div className="pr-alerts">
              {toReview.length > 0 && (
                <div className="pr-alert warn">
                  <span>{postCount(toReview.length,en)} {en ? 'to review' : 'por revisar'}</span>
                  <button type="button" onClick={() => setEditorId(toReview[0].id)}>Revisar</button>
                </div>
              )}
              {emptyDays.length > 0 && (
                <div className="pr-alert warn">
                  <span>{emptyDays.length} {emptyDays.length === 1 ? 'día vacío' : 'días vacíos'} este mes (desde el {emptyDays[0]})</span>
                  <button type="button" onClick={() => setSelectedDay(emptyDays[0])}>Ir</button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {viewingDay && !editorPost && selectedPosts.length > 0 && createPortal(
        <DayViewer date={selectedDate} posts={selectedPosts} en={en} connection={connection}
          tab={networkTab} setTab={setNetworkTab}
          filter={accountFilter} resetFilter={() => setAccountFilter('')} close={() => setViewingDay(false)}
          unassign={id => { setViewingDay(false); assign(id,null); }} edit={setEditorId} />, document.body,
      )}
      {editorPost && createPortal(
        <ReelEditor key={editorPost.id} post={editorPost} http={http} settings={settings} ytConnected={ytConnected} ttConnected={ttConnected} thConnected={thConnected} bsConnected={bsConnected} tbConnected={tbConnected} mdConnected={mdConnected} pnConnected={pnConnected} ytChannels={connection?.youtube?.channels || []} fbPages={connection?.facebook?.pages || []} igAccounts={connection?.instagram?.accounts || []} thAccounts={connection?.threads?.accounts || (connection?.threads?.account ? [connection.threads.account] : [])} visible={visible} onSaveSetting={saveSetting}
          onClose={() => setEditorId(null)}
          onChanged={refreshAll}
          onApprovedNext={() => openNextToReview(editorPost.id)}
          onDeleted={() => { setEditorId(null); refreshAll(); }}
          showToast={showToast} />,
        document.body,
      )}
      {toast && createPortal(<div className={`rl-toast ${toast.kind}`}>{toast.text}</div>, document.body)}
    </div>
    </VisiblePlatforms.Provider>
  );
}

// ---------- Editor de un reel ----------
function ReelEditor({ post, http, settings, ytConnected, ttConnected, thConnected, bsConnected, tbConnected, mdConnected, pnConnected, ytChannels = [], fbPages = [], igAccounts = [], thAccounts = [], visible, onSaveSetting, onClose, onChanged, onApprovedNext, onDeleted, showToast }) {
  const { lang } = useI18n();
  const en = lang === 'en';
  const plan = post.trendInfo?.plan;
  if (plan) {
    visible = PLATFORMS.filter(p => p.key === plan.platform);
    ytChannels = ytChannels.filter(a => a.id === plan.accountId);
    igAccounts = igAccounts.filter(a => a.id === plan.accountId);
    fbPages = fbPages.filter(a => a.id === plan.accountId);
    thAccounts = thAccounts.filter(a => a.id === plan.accountId);
  }
  // Una red no disponible: YouTube, TikTok o Threads sin la cuenta conectada
  const unavailable = (p) => (p.key === 'youtube' && !ytConnected) || (p.key === 'tiktok' && !ttConnected) || (p.key === 'threads' && !thConnected) || (p.key === 'bluesky' && !bsConnected) || (p.key === 'tumblr' && !tbConnected) || (p.key === 'mastodon' && !mdConnected) || (p.key === 'pinterest' && !pnConnected);
  const isVisible = (key) => visible.some(p => p.key === key);
  const [form, setForm] = useState(() => postToForm(post));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(null); // 'save' | 'approve' | 'ai' | 'publish'
  const [previewPlatform, setPreviewPlatform] = useState(toList(post.platforms).find(isVisible) || visible[0]?.key || 'instagram');
  const [hashtagInput, setHashtagInput] = useState('');
  const [fbTab, setFbTab] = useState(null); // Página de Facebook cuyo texto se edita (null = la principal)
  const [igTab, setIgTab] = useState(null); // cuenta de Instagram cuyo texto se edita (null = la principal)
  const [ytTab, setYtTab] = useState(null); // canal de YouTube cuyo texto se edita (null = el principal)
  const [thTab, setThTab] = useState(null); // perfil de Threads cuyo texto y variante se consultan
  const [aiNotes, setAiNotes] = useState('');
  const [assetTitle, setAssetTitle] = useState(post.assetTitle || '');
  const st = reelState(post);
  const readOnly = post.status === 'PUBLISHED' || Object.values(post.results || {}).some(r => r?.id && !r.simulated);
  const processing = post.aiStatus === 'PROCESSING';
  // Automático (por defecto): los textos se generan solos ~3 h antes de publicar con las tendencias del día
  const isAuto = post.textMode === 'auto';
  const trendLabel = post.trendInfo?.term || post.trendInfo?.bridge || null;
  const hasTiktok = form.platforms.includes('tiktok');

  // TikTok exige mostrar la cuenta y las opciones que permite antes de publicar: se piden al abrir el editor
  const [creator, setCreator] = useState(null);
  const [creatorError, setCreatorError] = useState(null);
  useEffect(() => {
    if (!hasTiktok || !ttConnected || readOnly || creator) return;
    http.getData('/reels/tiktok/creator-info')
      .then(r => { setCreator(r.data); setCreatorError(null); })
      .catch(e => setCreatorError(errMsg(e)));
  }, [hasTiktok, ttConnected, readOnly, creator, http]);
  const updateTiktok = (patch) => update({ tiktokOptions: { ...form.tiktokOptions, ...patch } });
  const tiktokProblem = hasTiktok ? tiktokOptionsProblem(form.tiktokOptions) : null;
  const tooLongForTiktok = hasTiktok && creator?.maxVideoDurationSec && post.durationSec > creator.maxVideoDurationSec;
  const tiktokInbox = form.tiktokOptions.mode === 'inbox';
  const copyTiktokText = async () => {
    const text = [(form.tiktokCaption || form.caption).trim(), form.hashtags.map(h => `#${h}`).join(' ')].filter(Boolean).join('\n\n');
    try { await navigator.clipboard.writeText(text); showToast('📋 Texto copiado: pégalo en TikTok al publicar el borrador'); }
    catch { showToast('No se pudo copiar el texto', 'err'); }
  };

  // Cuando la IA termina (o se recarga el reel) y no hay cambios sin guardar, refrescar el formulario
  useEffect(() => {
    if (!dirty) { setForm(postToForm(post)); setAssetTitle(post.assetTitle || ''); }
  }, [post.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const update = (patch) => { setForm(f => ({ ...f, ...patch })); setDirty(true); };
  const requestClose = () => {
    if (dirty && !confirm('Tienes cambios sin guardar. ¿Cerrar de todos modos?')) return;
    onClose();
  };

  const payload = () => {
    const { time, assetId, ...rest } = form;
    // En el modo enfocado en una red, las redes ocultas se quitan al guardar: así no se publica en una red que no se ve
    const platforms = visible.length < PLATFORMS.length ? rest.platforms.filter(isVisible) : rest.platforms;
    return { ...rest, platforms, ...(post.scheduledAt && time && { time }), ...(String(post.assetId || '') !== assetId && { assetId: assetId || null }) };
  };

  const save = async (extra = {}) => {
    const res = await http.putData('/reels', post.id, { ...payload(), ...extra });
    setDirty(false);
    await onChanged();
    return res.data.post;
  };

  const run = async (kind, fn) => {
    setBusy(kind);
    try { await fn(); } catch (e) { showToast(errMsg(e), 'err'); } finally { setBusy(null); }
  };

  const onSave = () => run('save', async () => {
    await save();
    showToast(plan && post.approved
      ? (en ? 'Saved. Approval required again.' : 'Guardado. Vuelve a aprobar el original.')
      : 'Cambios guardados');
  });
  const onApprove = () => run('approve', async () => {
    if (tiktokProblem) throw new Error(tiktokProblem);
    await save({ approved: true });
    showToast(plan ? (en ? 'Approved · ' : 'Aprobado · ') + plan.day + ' ' + plan.time + ' Bogotá' : post.scheduledAt ? `✔ Aprobado: se publicará el ${fmtDayLong(post.scheduledAt)} a las ${form.time}` : '✔ Aprobado (arrástralo a un día para programarlo)');
    onApprovedNext();
  });
  const onUnapprove = () => run('approve', async () => { await save({ approved: false }); showToast('Aprobación retirada'); });
  const onRegenerate = () => run('ai', async () => {
    if (!confirm('La revisión reemplazará los textos actuales. ¿Continuar?')) return;
    await http.postData(`/reels/${post.id}/ai`, { replaceTexts: true, notes: aiNotes, ...(String(post.assetId || '') !== form.assetId && { assetId: form.assetId || null }) });
    setDirty(false);
    await onChanged();
    showToast('Revisión completada');
  });
  // Cambiar entre textos automáticos (con tendencias) y manuales (los del editor)
  const onToggleTextMode = () => run('mode', async () => {
    const next = isAuto ? 'manual' : 'auto';
    if (next === 'auto' && (dirty || post.title || post.caption)) return showToast(en ? 'Manual text is protected.' : 'El texto manual está protegido.', 'err');
    await save({ textMode: next });
    showToast(next === 'auto' ? '⚡ Textos automáticos con tendencias' : '✍️ Textos manuales: se publican los del editor');
  });
  const onAutoNow = () => run('autotexts', async () => {
    if (dirty && !confirm('Se generarán todos los textos con las tendencias de hoy y se reemplazarán los actuales. ¿Continuar?')) return;
    await http.postData(`/reels/${post.id}/auto-texts`);
    setDirty(false);
    await onChanged();
    showToast('🔥 Textos generados con las tendencias de hoy');
  });
  const onPublishNow = () => run('publish', async () => {
    if (tiktokProblem) throw new Error(tiktokProblem);
    const targets = visible.filter(p => form.platforms.includes(p.key)).map(p => p.label.split(' ')[0]).join(' y ');
    if (!confirm(`🔴 Se va a publicar DE VERDAD en ${targets}.\n\n¿Publicar ahora?`)) return;
    if (dirty) await save();
    await http.postData(`/reels/${post.id}/publish`);
    await onChanged();
    showToast('⏫ Publicando… el video puede tardar unos minutos en procesarse y aparecer en el perfil');
  });
  const onDelete = async () => {
    if (!confirm('¿Eliminar este reel y su video?')) return;
    try { await http.deleteData('/reels', post.id); onDeleted(); } catch (e) { showToast(errMsg(e), 'err'); }
  };

  const lookupAsset = async () => {
    const id = parseInt(form.assetId, 10);
    if (isNaN(id)) { setAssetTitle(''); return; }
    try {
      const res = await http.getData(`/reels/asset/${id}?lang=${post.language}`);
      setAssetTitle(res.data.asset.titleEn || res.data.asset.title);
    } catch (e) { setAssetTitle(''); showToast(errMsg(e), 'err'); }
  };

  const togglePlatform = (key) => {
    const next = form.platforms.includes(key) ? form.platforms.filter(p => p !== key) : [...form.platforms, key];
    update({ platforms: next });
    if (!next.includes(previewPlatform) && next.length) setPreviewPlatform(next[0]);
  };

  const addHashtags = (raw) => {
    const tags = String(raw).split(/[\s,]+/).map(t => t.replace(/#/g, '')).filter(Boolean);
    if (!tags.length) return;
    update({ hashtags: [...new Set([...form.hashtags, ...tags])].slice(0, 5) });
    setHashtagInput('');
  };

  const textTabs = visible.filter(p => (p.key === 'tiktok' ? hasTiktok : form.platforms.includes(p.key)) || (p.key === 'youtube' && !ytConnected));
  const activeText = textTabs.some(p => p.key === previewPlatform) ? previewPlatform : textTabs[0]?.key;
  const threadsAccount = thAccounts.find(a => a.id === thTab) || thAccounts[0];
  const threadsInstagram = threadsAccount?.group?.id ? igAccounts.find(a => a.group?.id === threadsAccount.group.id) : null;
  const threadsCaption = (threadsInstagram && form.instagramVariants[threadsInstagram.id]?.caption) || form.caption;
  const threadsVariant = (account) => account?.group
    ? (en ? ['Original', 'Mirrored', 'Mirrored + tilt'][account.group.variantIndex] : account.group.variantLabel)
    : (en ? 'Original' : 'Original');
  const previewCaption = previewPlatform === 'threads' ? captionBody(threadsCaption)
    : previewPlatform === 'facebook' ? ((fbTab && fbTab !== fbPages[0]?.id && form.facebookVariants[fbTab]?.caption) || form.facebookCaption || form.caption)
    : previewPlatform === 'tiktok' ? (form.tiktokCaption || form.caption)
      : previewPlatform === 'instagram' && igTab && igTab !== igAccounts[0]?.id ? (form.instagramVariants[igTab]?.caption || form.caption)
        : form.caption;
  const checks = videoChecks({ ...post, platforms: form.platforms }, visible);

  return (
    <div className="pinterest-modal-overlay reels-publisher-modal rl-editor-overlay" onClick={requestClose}>
      <div className="pinterest-modal-content rl-editor" onClick={(e) => e.stopPropagation()}>
        <div className="pr-topbar">
          <h3>{post.subject || post.originalName}</h3>
          <span className={`rl-state st-${st.key}`}>{st.icon} {st.label}</span>
          {post.scheduledAt ? <span className="pr-topbar-stats">📅 {plan?.day || fmtDayLong(post.scheduledAt)}</span> : <span className="pr-topbar-stats">📥 En la bandeja (sin día)</span>}
          <ReelClose label={en ? 'Close editor' : 'Cerrar editor'} onClose={requestClose} />
        </div>

        <div className="rl-editor-body">
          {/* Vista previa */}
          <div className="rl-editor-preview">
            <div className="pr-size-toggle" role="group" aria-label="Plataforma de la vista previa">
              {visible.filter(p => form.platforms.includes(p.key)).map(p => (
                <button key={p.key} type="button" title={p.label}
                  className={previewPlatform === p.key ? 'on' : ''} onClick={() => setPreviewPlatform(p.key)}>{p.short}</button>
              ))}
            </div>
            <PhonePreview videoUrl={resolveMediaUrl(post.videoPath)} platform={previewPlatform} caption={previewCaption}
              hashtags={form.hashtags} title={(ytTab && ytTab !== ytChannels[0]?.id && form.youtubeVariants[ytTab]?.title) || form.title} />
            <ul className="rl-checks">{checks.map((c, i) => <li key={i} className={c.ok ? 'ok' : 'warn'}>{c.ok ? '✓' : '⚠'} {c.text}</li>)}</ul>
          </div>

          {/* Formulario */}
          <div className="rl-editor-form">
            <PlanLabel post={post} />
            {plan && <PlanTools post={post} form={form} en={en} update={update} readOnly={readOnly} blocked={!!busy || post.publishing}
              dirty={dirty} coverUrl={resolveMediaUrl(plan.cover)} coverAction={file => run('cover',async () => {
                if (file === 'retry') await http.postData('/reels/' + post.id + '/cover/retry', {});
                else {
                  const data = new FormData();
                  if (file) data.append('thumbnail',file);
                  else data.append('remove','true');
                  await http.postFormData('/reels/' + post.id + '/cover',data);
                }
                await onChanged();
                showToast(en ? 'Cover updated' : 'Portada actualizada');
              })} />}
            {processing ? (
              <div className="rl-ai-working"><span className="rl-spinner" />Revisando el video y preparando los textos…</div>
            ) : isAuto && !post.autoTextsAt && !readOnly ? (
              <div className="rl-ai-working rl-ai-none rl-auto-note">
                <span>⚡ <b>Textos automáticos:</b> se generan solos unas 3 h antes de publicar, solo con tendencias que coinciden con el modelo.</span>
                <button type="button" className="pr-btn ghost" onClick={onAutoNow} disabled={!!busy}>{busy === 'autotexts' ? '🔥 Generando…' : '🔥 Generar ahora con tendencias'}</button>
              </div>
            ) : post.aiStatus === 'NONE' ? (
              <div className="rl-ai-working rl-ai-none">
                <span>Este reel aún no tiene revisión.</span>
                <button type="button" className="pr-btn primary" onClick={onRegenerate} disabled={!!busy}>{busy === 'ai' ? '🔍 Generando…' : '🔍 Generar Metadatos'}</button>
              </div>
            ) : post.aiStatus === 'ERROR' ? (
              <div className="pr-alert err"><span>La revisión falló: {post.aiError}</span></div>
            ) : null}

            <section className="rl-section">
              <div className="rl-section-head">
                <span className="pr-side-eyebrow">{visible.length > 1 ? 'Asset y redes' : 'Asset y red'}</span>
              </div>
              <div className="rl-row">
                <label className="rl-field rl-field-asset">
                  Asset de STL HUB
                  <input type="number" className="form-input" placeholder="ID" value={form.assetId} disabled={readOnly || !!plan}
                    onChange={(e) => update({ assetId: e.target.value })} onBlur={lookupAsset} onKeyDown={(e) => e.key === 'Enter' && lookupAsset()} />
                </label>
                <div className="rl-asset-info">
                  {assetTitle ? <><b>🔗 {assetTitle}</b>{post.link && String(post.assetId) === form.assetId && <a href={post.link} target="_blank" rel="noreferrer">{post.link.replace('https://', '')} ↗</a>}</>
                    : <span className="rl-asset-none">Sin asset: escribe su ID (o nombra el video empezando por el ID, p. ej. &quot;11848 squall.mp4&quot;)</span>}
                </div>
              </div>
              <div className="rl-platform-toggles row">
                {visible.map(p => (
                  <button key={p.key} type="button" disabled={readOnly || !!plan || unavailable(p)} title={unavailable(p) ? `Conecta ${p.key === 'tiktok' ? 'tu cuenta de TikTok' : p.key === 'threads' ? 'tu cuenta de Threads' : p.key === 'bluesky' ? 'tu cuenta de Bluesky' : p.key === 'tumblr' ? 'tu blog de Tumblr' : p.key === 'mastodon' ? 'tu cuenta de Mastodon' : p.key === 'pinterest' ? 'Pinterest en Publicaciones → Pinterest' : 'tu canal de YouTube'} en la cabecera` : undefined}
                    className={`rl-platform-toggle ${form.platforms.includes(p.key) ? 'on' : ''} ${unavailable(p) ? 'rl-soon' : ''}`} onClick={() => togglePlatform(p.key)}>
                    <PlatformIcon platform={p.key} title={p.label} />{p.label}{unavailable(p) && <small>Sin conectar</small>}
                  </button>
                ))}
              </div>
            </section>

            <section className="rl-section">
              <div className="rl-section-head">
                <span className="pr-side-eyebrow">Textos</span>
                {post.aiGenerated && <span className="pr-ai ok">🔍 revisado</span>}
                {trendLabel && <span className="pr-ai ok rl-trend-badge" title={`Tendencia usada (${post.trendInfo?.kind === 'bridge' ? 'puente creativo' : post.trendInfo?.kind === 'seasonal' ? 'fecha' : 'relacionada'})${post.autoTextsAt ? ` · generados ${fmtTime(post.autoTextsAt)}` : ''}`}>🔥 {trendLabel}</span>}
                {!readOnly && !plan && (
                  <button type="button" className={`rl-mode-switch ${isAuto ? 'on' : ''}`} onClick={onToggleTextMode} disabled={!!busy || processing}
                    title={isAuto ? 'Automático: los textos se generan solos con tendencias ~3 h antes de publicar. Pulsa para pasar a manual.' : 'Manual: se publican los textos del editor. Pulsa para volver a automático.'}>
                    <span className="rl-mode-knob" />{isAuto ? '⚡ Automático' : '✍️ Manual'}
                  </button>
                )}
              </div>
              {textTabs.length > 0 && (
                <div className="rl-text-tabs" role="tablist" aria-label="Textos por red">
                  {textTabs.map(p => (
                    <button key={p.key} type="button" role="tab" aria-selected={activeText === p.key}
                      className={activeText === p.key ? 'on' : ''} onClick={() => setPreviewPlatform(p.key)}>
                      <PlatformIcon platform={p.key} title={p.label} />{p.label.replace(/ (Reels|Shorts)$/, '')}
                    </button>
                  ))}
                </div>
              )}

              {activeText === 'instagram' && (() => {
                const chosen = form.instagramAccounts ?? igAccounts.map(a => a.id);
                const current = igAccounts.find(a => a.id === igTab) || igAccounts[0];
                const isPrimary = !current || current.id === igAccounts[0]?.id;
                const included = !current || chosen.includes(current.id);
                const value = isPrimary ? form.caption : (form.instagramVariants[current.id]?.caption || '');
                return (
                  <>
                    {igAccounts.length > 1 && (
                      <div className="rl-subtabs">
                        {igAccounts.map((acc, i) => (
                          <div key={acc.id} className={`rl-subtab ${current?.id === acc.id ? 'on' : ''} ${chosen.includes(acc.id) ? '' : 'excluded'}`}>
                            <input type="checkbox" checked={chosen.includes(acc.id)} disabled={readOnly || !!plan} title={chosen.includes(acc.id) ? 'Publicar en esta cuenta' : 'No se publica en esta cuenta'}
                              onChange={(e) => update({ instagramAccounts: e.target.checked ? [...chosen, acc.id] : chosen.filter(id => id !== acc.id) })} />
                            <button type="button" onClick={() => setIgTab(acc.id)}>@{acc.username}<small>{i === 0 ? 'al momento' : `+${2 * i - 1} h`}</small></button>
                          </div>
                        ))}
                      </div>
                    )}
                    <label className={`rl-field ${included ? '' : 'rl-dim'}`}>
                      <span>Caption{current && igAccounts.length > 1 ? ` · @${current.username}` : ''} <small>{value.length}/2200</small></span>
                      <textarea className="form-input" rows="7" maxLength={2200} value={value} placeholder={isPrimary ? '' : form.caption}
                        disabled={readOnly || processing || !included}
                        onChange={(e) => (isPrimary
                          ? update({ caption: e.target.value })
                          : update({ instagramVariants: { ...form.instagramVariants, [current.id]: { caption: e.target.value } } }))} />
                    </label>
                    {igAccounts.length > 1 && <p className="rl-tt-note">🔗 El link va en la bio de cada cuenta. Las cuentas extra se publican solas a su hora.</p>}
                  </>
                );
              })()}

              {activeText === 'facebook' && (() => {
                const chosen = form.facebookPages ?? fbPages.map(x => x.id);
                const current = fbPages.find(pg => pg.id === fbTab) || fbPages[0];
                const isPrimary = !current || current.id === fbPages[0]?.id;
                const included = !current || chosen.includes(current.id);
                const value = isPrimary ? form.facebookCaption : (form.facebookVariants[current.id]?.caption || '');
                return (
                  <>
                    {fbPages.length > 1 && (
                      <div className="rl-subtabs">
                        {fbPages.map((pg, i) => (
                          <div key={pg.id} className={`rl-subtab ${current?.id === pg.id ? 'on' : ''} ${chosen.includes(pg.id) ? '' : 'excluded'}`}>
                            <input type="checkbox" checked={chosen.includes(pg.id)} disabled={readOnly || !!plan} title={chosen.includes(pg.id) ? 'Publicar en esta página' : 'No se publica en esta página'}
                              onChange={(e) => update({ facebookPages: e.target.checked ? [...chosen, pg.id] : chosen.filter(id => id !== pg.id) })} />
                            <button type="button" onClick={() => setFbTab(pg.id)}>{pg.name}<small>{i === 0 ? 'al momento' : `+${i * 2} h`}</small></button>
                          </div>
                        ))}
                      </div>
                    )}
                    <label className={`rl-field ${included ? '' : 'rl-dim'}`}>
                      <span>Caption{current && fbPages.length > 1 ? ` · ${current.name}` : ''} <small>{value.length}/2200</small></span>
                      <textarea className="form-input" rows="6" maxLength={2200} value={value}
                        placeholder={isPrimary ? 'Vacío = se usa el de Instagram' : (form.facebookCaption || form.caption)}
                        disabled={readOnly || processing || !included}
                        onChange={(e) => (isPrimary
                          ? update({ facebookCaption: e.target.value })
                          : update({ facebookVariants: { ...form.facebookVariants, [current.id]: { caption: e.target.value } } }))} />
                    </label>
                    <p className="rl-tt-note">🔗 El link va en el primer comentario{fbPages.length > 1 ? ', también en las páginas extra' : ''}.</p>
                  </>
                );
              })()}

              {activeText === 'youtube' && !ytConnected && (
                <div className="rl-field rl-soon-block" title="Conecta tu canal de YouTube en la cabecera">
                  <span>Título y descripción <small>Sin conectar</small></span>
                  <input type="text" className="form-input" disabled value={form.title} placeholder="Conecta YouTube para publicar también en Shorts" />
                </div>
              )}
              {activeText === 'youtube' && ytConnected && (() => {
                const chosen = form.youtubeChannels ?? ytChannels.map(c => c.id);
                const current = ytChannels.find(ch => ch.id === ytTab) || ytChannels[0];
                const isPrimary = !current || current.id === ytChannels[0]?.id;
                const included = !current || chosen.includes(current.id);
                const v = (!isPrimary && form.youtubeVariants[current.id]) || {};
                const setV = (patch) => update({ youtubeVariants: { ...form.youtubeVariants, [current.id]: { ...v, ...patch } } });
                const title = isPrimary ? form.title : (v.title || '');
                const description = isPrimary ? form.youtubeDescription : (v.description || '');
                return (
                  <>
                    {ytChannels.length > 1 && (
                      <div className="rl-subtabs">
                        {ytChannels.map((ch, i) => (
                          <div key={ch.id} className={`rl-subtab ${current?.id === ch.id ? 'on' : ''} ${chosen.includes(ch.id) ? '' : 'excluded'}`}>
                            <input type="checkbox" checked={chosen.includes(ch.id)} disabled={readOnly || !!plan} title={chosen.includes(ch.id) ? 'Publicar en este canal' : 'No se publica en este canal'}
                              onChange={(e) => update({ youtubeChannels: e.target.checked ? [...chosen, ch.id] : chosen.filter(id => id !== ch.id) })} />
                            <button type="button" onClick={() => setYtTab(ch.id)}>{ch.title}<small>{i === 0 ? 'al momento' : `+${i * 2} h`}</small></button>
                          </div>
                        ))}
                      </div>
                    )}
                    <label className={`rl-field ${included ? '' : 'rl-dim'}`}>
                      <span>Título <small>{title.length}/100</small></span>
                      <input type="text" className="form-input" maxLength={100} value={title} placeholder={isPrimary ? '' : form.title}
                        disabled={readOnly || processing || !included}
                        onChange={(e) => (isPrimary ? update({ title: e.target.value }) : setV({ title: e.target.value }))} />
                    </label>
                    <label className={`rl-field ${included ? '' : 'rl-dim'}`}>
                      <span>Descripción</span>
                      <textarea className="form-input" rows="4" value={description} placeholder={isPrimary ? '' : form.youtubeDescription}
                        disabled={readOnly || processing || !included}
                        onChange={(e) => (isPrimary ? update({ youtubeDescription: e.target.value }) : setV({ description: e.target.value }))} />
                    </label>
                    <label className="rl-field rl-field-inline">
                      <span>Privacidad <small>todos los Shorts</small></span>
                      <select className="form-input" value={settings.youtubePrivacy || 'public'} disabled={readOnly} onChange={(e) => onSaveSetting({ youtubePrivacy: e.target.value })}>
                        <option value="public">Público</option>
                        <option value="unlisted">No listado</option>
                        <option value="private">Privado</option>
                      </select>
                    </label>
                    <p className="rl-tt-note">{plan ? (en ? 'Use your profile link in the call to action.' : 'Dirige al enlace del perfil en la descripción.') : '🔗 El link va al final de la descripción.'}</p>
                  </>
                );
              })()}

              {activeText === 'tiktok' && (
                <label className="rl-field">
                  <span>Texto <small>{form.tiktokCaption.length}/2200</small></span>
                  <textarea className="form-input" rows="6" maxLength={2200} value={form.tiktokCaption}
                    placeholder={isVisible('instagram') ? 'Vacío = se usa el de Instagram' : 'Descripción del video'} disabled={readOnly || processing}
                    onChange={(e) => update({ tiktokCaption: e.target.value })} />
                </label>
              )}

              {plan && ['threads', 'bluesky', 'mastodon', 'tumblr'].includes(activeText) && (
                <label className="rl-field">{en ? 'Text' : 'Texto'}
                  <textarea className="form-input" rows={5} value={form.caption} disabled={readOnly} onChange={e => update({ caption: e.target.value })} />
                </label>
              )}
              {!plan && activeText === 'threads' && (
                <div className="rl-field">
                  <span>{en ? 'Text' : 'Texto'} <small>{en ? 'automatic' : 'automático'}</small></span>
                  {thAccounts.length > 0 && (
                    <div className="rl-subtabs" role="group" aria-label={en ? 'Threads account preview' : 'Vista previa por cuenta de Threads'}>
                      {thAccounts.map(acc => (
                        <div key={acc.id} className={`rl-subtab ${threadsAccount?.id === acc.id ? 'on' : ''}`}>
                          <button type="button" aria-pressed={threadsAccount?.id === acc.id} onClick={() => setThTab(acc.id)} title={threadsVariant(acc)}>
                            @{acc.username}<small>{acc.group?.label || (en ? 'Additional account' : 'Cuenta adicional')}</small>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="rl-tt-note">{en
                    ? 'With Threads selected, the reel is sent to all connected Threads accounts. Each group uses its Instagram caption without the header or footer, followed by the model link.'
                    : 'Con Threads marcado, el reel se envía a todas las cuentas de Threads conectadas. Cada grupo usa su caption de Instagram sin cabecera ni pie, seguido del link del modelo.'}</p>
                  {threadsAccount && <p className="rl-tt-note">@{threadsAccount.username} · {threadsVariant(threadsAccount)}. {en ? 'The player previews the original video.' : 'El reproductor muestra el video original.'}</p>}
                  <pre className="rl-threads-preview">{captionBody(threadsCaption) || (en ? 'Write or generate the Instagram caption to preview the Threads text' : 'Escribe o genera el caption de Instagram para ver el texto de Threads')}{post.link ? `\n\n🔗 ${post.link}` : ''}</pre>
                </div>
              )}

              {!plan && activeText === 'bluesky' && (
                <div className="rl-field">
                  <span>Texto <small>automático · máx. 300 caracteres</small></span>
                  <p className="rl-tt-note">Igual que Threads: el caption de Instagram sin la cabecera ni el pie, recortado a 300 caracteres, y al final el link del modelo (clicable).</p>
                  <pre className="rl-threads-preview">{captionBody(form.caption) || 'Escribe o genera el caption para ver el texto de Bluesky'}{post.link ? `

🔗 ${post.link}` : ''}</pre>
                </div>
              )}

              {!plan && activeText === 'mastodon' && (
                <div className="rl-field">
                  <span>Texto <small>automático · máx. 500 caracteres</small></span>
                  <p className="rl-tt-note">El caption de Instagram sin la cabecera ni el pie, el link del modelo y hasta 5 hashtags del reel (en Mastodon no hay algoritmo: los hashtags son cómo te encuentran).</p>
                  <pre className="rl-threads-preview">{captionBody(form.caption) || 'Escribe o genera el caption para ver el texto de Mastodon'}{post.link ? `\n\n🔗 ${post.link}` : ''}</pre>
                </div>
              )}

              {!plan && activeText === 'tumblr' && (
                <div className="rl-field">
                  <span>Texto <small>automático</small></span>
                  <p className="rl-tt-note">El video, debajo el caption de Instagram sin la cabecera ni el pie, una tarjeta con el link del modelo y los hashtags como etiquetas de Tumblr.</p>
                  <pre className="rl-threads-preview">{captionBody(form.caption) || 'Escribe o genera el caption para ver el texto de Tumblr'}{post.link ? `\n\n🔗 ${post.link}` : ''}</pre>
                </div>
              )}

              {activeText === 'pinterest' && (
                <div className="rl-field">
                  <span>Pin de video <small>en inglés · lo redacta la IA para Pinterest</small></span>
                  <p className="rl-tt-note">
                    Pinterest funciona como buscador: título con el nombre del modelo y palabras clave, y una descripción que invita a hacer clic.
                    El pin lleva directo a la página del modelo en inglés.
                    {!form.pinterestTitle && ' Si lo dejas vacío, la IA lo genera (botón "Textos para otros canales y Pinterest" o al publicar).'}
                  </p>
                  <label className="rl-field">
                    <span>Título <small>{form.pinterestTitle.length}/100</small></span>
                    <input type="text" className="form-input" maxLength={100} value={form.pinterestTitle}
                      placeholder="Se genera con la IA" disabled={readOnly || processing}
                      onChange={(e) => update({ pinterestTitle: e.target.value })} />
                  </label>
                  <label className="rl-field">
                    <span>Descripción <small>{form.pinterestDescription.length}/500</small></span>
                    <textarea className="form-input" rows="6" maxLength={500} value={form.pinterestDescription}
                      placeholder="Se genera con la IA" disabled={readOnly || processing}
                      onChange={(e) => update({ pinterestDescription: e.target.value })} />
                  </label>
                </div>
              )}

              {form.platforms.some(p => p !== 'youtube' && isVisible(p)) && (
                <div className="rl-field rl-hashtags">
                  <span>Hashtags <small>{form.hashtags.length}/5 · para todas las redes menos YouTube</small></span>
                  <div className="rl-chips">
                    {form.hashtags.map(h => (
                      <span key={h} className="rl-chip">#{h}{!readOnly && <button type="button" onClick={() => update({ hashtags: form.hashtags.filter(x => x !== h) })}>✕</button>}</span>
                    ))}
                    {!readOnly && form.hashtags.length < 5 && (
                      <input className="rl-chip-input" placeholder="+ hashtag" value={hashtagInput} onChange={(e) => setHashtagInput(e.target.value)}
                        onKeyDown={(e) => { if (['Enter', ',', ' '].includes(e.key)) { e.preventDefault(); addHashtags(hashtagInput); } }}
                        onBlur={() => addHashtags(hashtagInput)} />
                    )}
                  </div>
                </div>
              )}

              {!readOnly && !plan && (
                <div className="rl-regenerate">
                  <input type="text" className="form-input" placeholder="Notas para la revisión (opcional): ej. es una figura premium de colección" value={aiNotes} onChange={(e) => setAiNotes(e.target.value)} />
                  <button type="button" className="pr-btn" onClick={onRegenerate} disabled={!!busy || processing}>{busy === 'ai' ? '🔍 Revisando…' : '🔍 Re-revisar'}</button>
                </div>
              )}
            </section>

            {hasTiktok && isVisible('tiktok') && (
              <section className="rl-section rl-tt">
                <div className="rl-section-head">
                  <span className="pr-side-eyebrow"><PlatformIcon platform="tiktok" /> Publicación en TikTok</span>
                </div>
                {!ttConnected ? (
                  <p className="pr-muted">Conecta tu cuenta de TikTok en la cabecera para elegir las opciones de publicación.</p>
                ) : creatorError ? (
                  <div className="pr-alert err"><span>No se pudo leer la cuenta de TikTok: {creatorError}</span></div>
                ) : !creator && !readOnly ? (
                  <p className="pr-muted"><span className="rl-spinner" /> Leyendo tu cuenta de TikTok…</p>
                ) : (
                  <>
                    {creator && (
                      <div className="rl-tt-creator">
                        {creator.avatarUrl && <img src={creator.avatarUrl} alt="" />}
                        <div><b>{creator.nickname}</b>{creator.username && <small>@{creator.username}</small>}</div>
                        <span className="pr-muted">Se publicará en esta cuenta</span>
                      </div>
                    )}
                    {tooLongForTiktok && <div className="pr-alert err"><span>El video dura más de lo que permite tu cuenta de TikTok ({fmtDuration(creator.maxVideoDurationSec)}).</span></div>}
                    <div className="rl-tt-mode" role="radiogroup" aria-label="Cómo se publica en TikTok">
                      <label className={tiktokInbox ? 'on' : ''}>
                        <input type="radio" name={`tt-mode-${post.id}`} checked={tiktokInbox} disabled={readOnly} onChange={() => updateTiktok({ mode: 'inbox' })} />
                        <span><b>Enviar a borradores</b><small>Llega a la bandeja de tu app de TikTok y lo publicas desde el móvil.</small></span>
                      </label>
                      <label className={!tiktokInbox ? 'on' : ''}>
                        <input type="radio" name={`tt-mode-${post.id}`} checked={!tiktokInbox} disabled={readOnly} onChange={() => updateTiktok({ mode: 'direct' })} />
                        <span><b>Publicar directo</b><small>Se publica solo a su hora con las opciones de abajo.</small></span>
                      </label>
                    </div>
                    {tiktokInbox ? (
                      <div className="rl-tt-inbox">
                        <p className="rl-tt-note">A su hora el video se envía a tu bandeja de TikTok (te llega una notificación). Ábrelo, pega el texto y publícalo: allí eliges la privacidad. TikTok no permite enviar el texto a borradores.</p>
                        <button type="button" className="pr-btn" onClick={copyTiktokText}>📋 Copiar texto y hashtags</button>
                      </div>
                    ) : (
                    <>
                    <label className="rl-field">
                      <span>Quién puede ver este video</span>
                      <select className="form-input" value={form.tiktokOptions.privacyLevel || ''} disabled={readOnly}
                        onChange={(e) => updateTiktok({ privacyLevel: e.target.value || null })}>
                        <option value="" disabled>Elige una opción…</option>
                        {(creator?.privacyLevelOptions || (form.tiktokOptions.privacyLevel ? [form.tiktokOptions.privacyLevel] : [])).map(level => (
                          <option key={level} value={level} disabled={level === 'SELF_ONLY' && form.tiktokOptions.brandedContent}>
                            {TIKTOK_PRIVACY[level] || level}{level === 'SELF_ONLY' && form.tiktokOptions.brandedContent ? ' (no disponible con contenido de marca)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="rl-field">
                      <span>Permitir a los usuarios</span>
                      <div className="rl-tt-checks">
                        {[['allowComment', 'Comentar', 'commentDisabled'], ['allowDuet', 'Dúo', 'duetDisabled'], ['allowStitch', 'Stitch', 'stitchDisabled']].map(([key, label, off]) => (
                          <label key={key} className={creator?.[off] ? 'off' : ''} title={creator?.[off] ? 'Desactivado en la configuración de tu cuenta de TikTok' : undefined}>
                            <input type="checkbox" checked={!creator?.[off] && !!form.tiktokOptions[key]} disabled={readOnly || !!creator?.[off]}
                              onChange={(e) => updateTiktok({ [key]: e.target.checked })} />
                            {label}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="rl-field rl-tt-commercial">
                      <label className="rl-tt-switch">
                        <input type="checkbox" checked={form.tiktokOptions.commercial} disabled={readOnly}
                          onChange={(e) => updateTiktok({ commercial: e.target.checked, ...(!e.target.checked && { yourBrand: false, brandedContent: false }) })} />
                        <span><b>Divulgar contenido del video</b><small>Activa esto si el video promociona productos, servicios o marcas a cambio de algo de valor.</small></span>
                      </label>
                      {form.tiktokOptions.commercial && (
                        <div className="rl-tt-checks column">
                          <label>
                            <input type="checkbox" checked={form.tiktokOptions.yourBrand} disabled={readOnly} onChange={(e) => updateTiktok({ yourBrand: e.target.checked })} />
                            <span><b>Tu marca</b><small>Promocionas tu propio negocio o marca.</small></span>
                          </label>
                          <label>
                            <input type="checkbox" checked={form.tiktokOptions.brandedContent} disabled={readOnly}
                              onChange={(e) => updateTiktok({ brandedContent: e.target.checked, ...(e.target.checked && form.tiktokOptions.privacyLevel === 'SELF_ONLY' && { privacyLevel: null }) })} />
                            <span><b>Contenido de marca</b><small>Promocionas a otra marca o a un tercero.</small></span>
                          </label>
                          {form.tiktokOptions.brandedContent
                            ? <p className="rl-tt-note">El video se etiquetará como <b>&quot;Colaboración pagada&quot;</b>.</p>
                            : form.tiktokOptions.yourBrand ? <p className="rl-tt-note">El video se etiquetará como <b>&quot;Contenido promocional&quot;</b>.</p>
                              : <p className="rl-tt-note warn">Elige al menos una opción.</p>}
                        </div>
                      )}
                    </div>
                    {tiktokProblem && !readOnly && <p className="rl-tt-note warn">⚠ {tiktokProblem}</p>}
                    <p className="rl-tt-consent">
                      Al publicar, aceptas la{' '}
                      {form.tiktokOptions.brandedContent && <><a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Política de contenido de marca</a> y la{' '}</>}
                      <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Confirmación de uso de música</a> de TikTok.
                      {' '}Tras publicar, el video puede tardar unos minutos en procesarse y aparecer en tu perfil.
                    </p>
                    </>
                    )}
                  </>
                )}
              </section>
            )}

            {/* Solo las redes en las que el link se añade solo (comentario de Facebook, descripción de YouTube) */}
            {!['instagram', 'youtube'].includes(plan?.platform) && visible.some(p => p.linkHint && form.platforms.includes(p.key)) && (
            <section className="rl-section">
              <div className="rl-section-head"><span className="pr-side-eyebrow">Enlaces al publicar</span></div>
              <ul className="rl-link-plan">
                {visible.filter(p => p.linkHint && form.platforms.includes(p.key)).map(p => (
                  <li key={p.key}><PlatformIcon platform={p.key} title={p.label} />{p.linkHint}</li>
                ))}
              </ul>
            </section>
            )}

            {post.publishing && (
              <div className="rl-ai-working"><span className="rl-spinner" />Publicando… el video puede tardar unos minutos en procesarse.</div>
            )}
            {post.results && Object.keys(post.results).length > 0 && (
              <section className="rl-section">
                <div className="rl-section-head"><span className="pr-side-eyebrow">Resultado</span>{post.simulated && <span className="rl-sim-badge">simulado</span>}</div>
                <ul className="rl-results">
                  {visible.filter(p => post.results[p.key]).map(p => {
                    const r = post.results[p.key];
                    return (
                      <li key={p.key}>
                        <PlatformIcon platform={p.key} title={p.label} />{p.key === 'threads' ? `Threads · @${r.username || thAccounts.find(a => a.legacyResultKey)?.username || 'cuenta'}` : p.label}
                        {r.url ? <a href={r.url} target="_blank" rel="noreferrer">Ver publicación ↗</a> : r.id ? <code>{r.id}</code> : null}
                        {p.key === 'facebook' && !r.simulated && <small>{r.commentId ? '💬 link comentado' : '⚠ sin comentario con link'}</small>}
                        {p.key === 'tiktok' && r.privacy && <small>{TIKTOK_PRIVACY[r.privacy] || r.privacy}</small>}
                        {p.key === 'threads' && r.deferred && <small>⏳ {en ? 'Scheduled for' : 'Sale a las'} {fmtTime(r.publishAt)}</small>}
                        {p.key === 'threads' && r.failed && <small>⚠ {r.error || (en ? 'Failed' : 'Falló')}</small>}
                        {(p.key !== 'threads' || r.id) && '✓'}
                      </li>
                    );
                  })}
                  {Object.entries(post.results).filter(([key]) => key.startsWith('instagram:')).map(([key, r]) => (
                    <li key={key}>
                      <PlatformIcon platform="instagram" title="Instagram" />Instagram · @{r.username || 'cuenta'}
                      {r.url ? <a href={r.url} target="_blank" rel="noreferrer">Ver publicación ↗</a> : r.id ? <code>{r.id}</code> : null}
                      {r.deferred && <small>⏳ sale a las {new Date(r.publishAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</small>}
                      {r.failed && <small>⚠ {r.error || 'falló'}</small>}
                      {r.id && '✓'}
                    </li>
                  ))}
                  {Object.entries(post.results).filter(([key]) => key.startsWith('facebook:')).map(([key, r]) => (
                    <li key={key}>
                      <PlatformIcon platform="facebook" title="Facebook" />Facebook · {r.pageName || 'página'}
                      {r.url ? <a href={r.url} target="_blank" rel="noreferrer">Ver publicación ↗</a> : r.id ? <code>{r.id}</code> : null}
                      {r.deferred && <small>⏳ sale a las {new Date(r.publishAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</small>}
                      {r.failed && <small>⚠ {r.error || 'falló'}</small>}
                      {r.id && !r.simulated && <small>{r.commentId ? '💬 link comentado' : r.pendingComment ? '💬 link al publicarse' : '⚠ sin comentario con link'}</small>}
                      {r.id && '✓'}
                    </li>
                  ))}
                  {Object.entries(post.results).filter(([key]) => key.startsWith('youtube:')).map(([key, r]) => (
                    <li key={key}>
                      <PlatformIcon platform="youtube" title="YouTube" />YouTube · {r.channelTitle || 'canal'}
                      {r.url ? <a href={r.url} target="_blank" rel="noreferrer">Ver publicación ↗</a> : r.id ? <code>{r.id}</code> : null}
                      {r.deferred && <small>⏳ sale a las {new Date(r.publishAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</small>}
                      {r.failed && <small>⚠ {r.error || 'falló'}</small>}
                      {r.id && '✓'}
                    </li>
                  ))}
                  {isVisible('threads') && Object.entries(post.results).filter(([key]) => key.startsWith('threads:')).map(([key, r]) => (
                    <li key={key}>
                      <PlatformIcon platform="threads" title="Threads" />Threads · @{r.username || thAccounts.find(a => a.id === (r.accountId || key.slice(8)))?.username || (en ? 'account' : 'cuenta')}
                      {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{en ? 'View post' : 'Ver publicación'} ↗</a> : r.id ? <code>{r.id}</code> : null}
                      {r.deferred && <small>⏳ {en ? 'Scheduled for' : 'Sale a las'} {fmtTime(r.publishAt)}</small>}
                      {r.failed && <small>⚠ {r.error || (en ? 'Failed' : 'Falló')}</small>}
                      {r.id && '✓'}
                    </li>
                  ))}
                </ul>
                {post.publishedAt && <p className="pr-muted">Publicado el {new Date(post.publishedAt).toLocaleString('es')}</p>}
              </section>
            )}
            {post.errorMessage && <div className="pr-alert err"><span>{post.errorMessage}</span></div>}
          </div>
        </div>

        {/* Barra de acciones */}
        {!readOnly && !post.publishing && (
          <div className="rl-editor-footer">
            <button type="button" className="pr-btn ghost rl-danger" onClick={onDelete}>🗑 Eliminar</button>
            {post.scheduledAt && !plan && (
              <label className="rl-time">
                🕒 Hora
                <input type="time" value={form.time} onChange={(e) => update({ time: e.target.value })} />
              </label>
            )}
            <span className="pr-spacer" />
            {!plan && <button type="button" className="pr-btn rl-publish-real" onClick={onPublishNow} disabled={!!busy || processing || !!tiktokProblem} title={tiktokProblem || undefined}>
              {post.status === 'FAILED' ? '🔄 Reintentar publicación' : '🚀 Publicar ahora'}
            </button>}
            {dirty && <button type="button" className="pr-btn" onClick={onSave} disabled={!!busy}>{busy === 'save' ? 'Guardando…' : '💾 Guardar'}</button>}
            {post.approved
              ? <button type="button" className="pr-btn on" onClick={onUnapprove} disabled={!!busy}>✔ Aprobado · quitar</button>
              : <button type="button" className="pr-btn primary rl-approve" onClick={onApprove} disabled={!!busy || processing || !!tiktokProblem || (!!plan && !post.scheduledAt)} title={tiktokProblem || undefined}>{busy === 'approve' ? 'Aprobando…' : '✔ Aprobar y siguiente'}</button>}
          </div>
        )}
      </div>
    </div>
  );
}
