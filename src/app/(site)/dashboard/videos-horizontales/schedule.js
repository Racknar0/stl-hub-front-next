export const API = '/reels/horizontal';

export function mediaUrl(path) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.replace(/^\/+/, '').replace(/^uploads\//, '');
  const base = process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads';
  return base.replace(/\/$/, '') + '/' + clean.split('/').map(encodeURIComponent).join('/');
}

export function statusLabel(status, en) {
  const labels = {
    scheduled: ['Programado', 'Scheduled'], paused: ['En pausa', 'Paused'],
    published: ['Publicado', 'Published'], rendering: ['En montaje', 'Rendering'],
    running: ['En curso', 'Running'], failed: ['Error', 'Failed'],
    ready: ['Listo', 'Ready'], pending: ['Pendiente', 'Pending'],
    publishing: ['Publicando', 'Publishing'], done: ['Publicado', 'Published'],
  };
  return labels[status?.toLowerCase()]?.[en ? 1 : 0] || status || '—';
}

export function stamp(value, en, options = { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) {
  const date = new Date(value?.length === 10 ? value + 'T12:00:00Z' : value);
  if (!value || Number.isNaN(+date)) return '—';
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'es-CO', { timeZone:'America/Bogota', ...options }).format(date);
}

export function week(status) {
  if (!status) return [];
  const { v2, kpis } = status;
  const slots = v2?.slots || (kpis?.dailySlots || []).map(s => ({
    ...s, status: s.state, day: new Date(Date.parse(s.at) - 5*3600000).toISOString().slice(0,10),
  }));
  const days = new Map();
  for (const slot of slots) {
    if (!days.has(slot.day)) days.set(slot.day, []);
    days.get(slot.day).push(slot);
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, entries]) => ({
    day, entries: entries.sort((a,b) => a.time.localeCompare(b.time)),
  }));
}

export function validateFiles(files, en, music = false) {
  const seen = new Set();
  for (const file of files) {
    if (music) {
      if (!/\.mp3$/i.test(file.name) || !file.size || file.size > 10*1024*1024) {
        return file.name + (en ? ' · Use MP3 up to 10 MB.' : ' · Usa MP3 de hasta 10 MB.');
      }
      if (seen.has(file.name)) return file.name + (en ? ' · Duplicate track.' : ' · Pista repetida.');
      seen.add(file.name);
      continue;
    }
    const match = file.name.match(/^([1-9]\d*)(?:-10s)?\.mp4$/i);
    if (!match || Number(match[1]) > 2147483647) return file.name + (en ? ' · Use ID.mp4 or ID-10s.mp4.' : ' · Usa ID.mp4 o ID-10s.mp4.');
    if (!file.size || file.size > 30*1024*1024) return file.name + (en ? ' · Empty file or larger than 30 MB.' : ' · Archivo vacío o mayor de 30 MB.');
    if (seen.has(match[1])) return file.name + (en ? ' · Duplicate model.' : ' · Modelo repetido.');
    seen.add(match[1]);
  }
  return '';
}

export function publicationAllowed(item, facebook, page) {
  if (!Number.isSafeInteger(Number(item?.id)) || Number(item.id) < 1 || !item.videoPath) return false;
  if (facebook) return item.status === 'PUBLISHED' && !!page && !item.facebook?.publishing && !item.facebook?.published && !item.fbSynced;
  return !item.youtubeUrl && !item.youtubeVideoId && ['READY','FAILED'].includes(item.status);
}

export function validSelection(ids) {
  return Array.isArray(ids) && ids.length >= 18 && ids.length <= 24 &&
    ids.every(id => Number.isSafeInteger(id) && id > 0) && new Set(ids).size === ids.length;
}
