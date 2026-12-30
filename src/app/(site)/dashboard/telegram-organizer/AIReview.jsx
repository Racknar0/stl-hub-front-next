import { useEffect, useMemo, useRef, useState } from 'react';
import { Autocomplete, Dialog, TextField, ThemeProvider, createTheme } from '@mui/material';
import FolderIcon from '@mui/icons-material/Folder';
import { checkWorker, classifyImage, nearby } from '@/services/OrganizerAI';
import useStore from '@/store/useStore';
import './AIReview.scss';

const theme = createTheme({ palette: { mode: 'dark', primary: { main: '#ffae29' } } });
const pageSize = 12;

export default function AIReview({ files, imageUrl, close, apply, undo, history }) {
  const en = useStore(s => s.language === 'en');
  const user = useStore(s => s.userId);
  const t = (es, english) => en ? english : es;
  const key = 'organizer.draft.v1.' + user;
  const [draft, setDraft] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  });
  const [tab, setTab] = useState('folders');
  const [page, setPage] = useState(0);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [zoom, setZoom] = useState('');
  const [edit, setEdit] = useState('');
  const [limit, setLimit] = useState(20);
  const job = useRef(null);
  const anchors = useMemo(() => files.filter(f => f.type === 'anchor').map(f => f.name), [files]);
  const { groups, pending, trash, queue } = useMemo(() => {
    const valid = new Set(anchors);
    const groups = new Map(), pending = [], trash = [], queue = [];
    files.forEach(({ name, type }, index) => {
      if (type !== 'image') return;
      const row = draft[name];
      if (!row) return queue.push(index);
      if (row.target === 'trash') return trash.push(name);
      if (!valid.has(row.target)) return pending.push(name);
      if (!groups.has(row.target)) groups.set(row.target, []);
      groups.get(row.target).push(name);
    });
    return { groups, pending, trash, queue };
  }, [files, draft, anchors]);

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(draft)); }
    catch { setMessage(en ? 'Cannot save draft locally' : 'No se pudo guardar el borrador local'); }
  }, [key, draft, en]);
  useEffect(() => () => job.current?.abort(), []);

  function stop() {
    job.current?.abort();
    job.current = null;
    setRunning(false);
  }

  async function analyze() {
    const controller = new AbortController();
    const { signal } = controller;
    job.current = controller;
    setRunning(true);
    setMessage('');
    try {
      const { paused } = await checkWorker(signal);
      if (paused) return setMessage(t('Reanuda AI Worker en Windows.', 'Resume AI Worker on Windows.'));
      for (const i of queue.slice(0, limit)) {
        const name = files[i].name;
        const result = await classifyImage(name, nearby(files, i), en, signal);
        if (signal.aborted) return;
        setDraft(prev => ({ ...prev, [name]: result }));
      }
    } catch (err) {
      if (!signal.aborted) setMessage(err.response?.status === 409
        ? t('Worker ocupado o pausado. Reanuda el lote cuando esté libre.', 'Worker paused or busy. Retry when ready.')
        : t('Análisis detenido. Comprueba AI Worker, Ollama y el permiso de red local. ', 'Stopped. Check AI Worker, Ollama and local network permission. ') + err.message);
    } finally {
      if (job.current === controller) stop();
    }
  }

  function assign(name, target) {
    setDraft(prev => ({ ...prev, [name]: { target, reason: t('Corrección manual', 'Manual correction') } }));
    setEdit('');
  }

  async function confirm(target, names) {
    const question = target === 'trash'
      ? t('¿Mover esta imagen a la papelera del VPS?', 'Move this image to server trash?')
      : t('¿Crear esta carpeta con sus imágenes?', 'Create this folder with its images?');
    if (!window.confirm(question + '\n' + (target === 'trash' ? names[0] : target) + ' · ' + names.length)) return;
    setSaving(true);
    setMessage('');
    try {
      const result = await apply(target, names);
      setMessage(result);
    } catch (err) {
      setMessage(err.message);
    } finally { setSaving(false); }
  }

  const tabs = [
    ['folders', t('Carpetas', 'Folders'), groups.size],
    ['pending', t('Dudas', 'Uncertain'), pending.length],
    ['trash', t('Papelera propuesta', 'Proposed trash'), trash.length],
    ['history', t('Aplicado esta sesión', 'Applied this session'), history.length],
  ];
  const list = tab === 'folders' ? Array.from(groups) : tab === 'trash' ? trash : tab === 'pending' ? pending : history;
  const last = Math.max(0, Math.ceil(list.length / pageSize) - 1);
  const offset = Math.min(page, last) * pageSize;
  const total = files.length - anchors.length;
  const busy = running || saving;
  const card = name => (
    <article key={name}>
      <button className="ai-photo" onClick={() => setZoom(name)}>
        <img loading="lazy" src={imageUrl(name)} alt={name} />
      </button>
      <small title={name}>{name}</small>
      <p>{draft[name].reason}</p>
      <footer>
        <button disabled={saving} onClick={() => setEdit(name)}>{t('Asignar', 'Assign')}</button>
        {tab !== 'pending' && <button disabled={saving} onClick={() => assign(name, 'pending')}>
          {tab === 'trash' ? t('Recuperar', 'Recover') : t('Separar', 'Detach')}
        </button>}
        {tab !== 'trash'
          ? <button disabled={saving} onClick={() => assign(name, 'trash')}>{t('Descartar', 'Discard')}</button>
          : <button className="ai-danger" disabled={busy} onClick={() => confirm('trash', [name])}>{t('Mover a papelera', 'Move to trash')}</button>}
      </footer>
    </article>
  );

  return <ThemeProvider theme={theme}>
    <Dialog open fullScreen onClose={() => { if (!saving) { stop(); close(); } }}>
      <div className="ai-review">
        <header>
          <div>
            <strong>STL-HUB &nbsp; / &nbsp; TELEGRAM</strong>
            <h2>{t('Revisión de IA', 'AI review')}</h2>
          </div>
          <select aria-label={t('Tamaño del lote', 'Batch size')} disabled={busy} value={limit} onChange={e => setLimit(Number(e.target.value))}>
            {[20, 100, 100000].map(n => <option key={n} value={n}>{n === 100000 ? t('Todas', 'All') : n + t(' fotos', ' photos')}</option>)}
          </select>
          <button className="ai-main" disabled={saving || (!running && !queue.length)} onClick={running ? stop : analyze}>
            {running ? t('Pausar', 'Pause') : t('Analizar lote', 'Analyze batch')}
          </button>
          <button disabled={busy} onClick={() => {
            if (window.confirm(t('¿Reiniciar las propuestas y correcciones locales?', 'Reset local suggestions and edits?'))) setDraft({});
          }}>{t('Reiniciar', 'Reset')}</button>
          <button disabled={saving} onClick={() => { stop(); close(); }}>{t('Cerrar', 'Close')} ×</button>
        </header>
        <progress max={total || 1} value={total - queue.length} />
        <p>{total - queue.length} / {total} · {t('Borrador en este navegador. Mantén abierto el panel durante el análisis. Solo se mueven archivos al confirmar.', 'Draft on this browser. Keep this panel open while analyzing. Files move only on confirmation.')}</p>
        <nav>{tabs.map(([id, label, count]) => <button key={id} aria-pressed={id === tab} onClick={() => { setTab(id); setPage(0); }}>{label} <b>{count}</b></button>)}</nav>
        <div role="status">{saving ? t('Aplicando…', 'Applying…') : message}</div>
        {last > 0 && <footer>
          <button disabled={!offset} onClick={() => setPage(offset / pageSize - 1)}>←</button>
          {offset / pageSize + 1} / {last + 1}
          <button disabled={offset / pageSize === last} onClick={() => setPage(offset / pageSize + 1)}>→</button>
        </footer>}
        {!list.length && <section>{running ? t('Analizando en tu PC…', 'Analyzing on your PC…') : t('Sin resultados aquí. Para empezar, abre AI Worker en Windows y pulsa Analizar lote.', 'Nothing here yet. Start AI Worker on Windows and click Analyze batch.')}</section>}
        <div className={['trash','pending'].includes(tab) ? 'ai-grid' : ''}>
          {list.slice(offset, offset + pageSize).map((entry, i) => {
            if (tab === 'history') return <section key={i}>
              <footer><strong>{entry.label}</strong>
                {entry.latest && <button disabled={busy} onClick={async () => {
                  setSaving(true);
                  try { await undo(); setMessage(''); } finally { setSaving(false); }
                }}>{t('Deshacer', 'Undo')}</button>}
              </footer>
              {entry.items.map(item => <p key={item.name}>{item.name}</p>)}
            </section>;
            if (tab !== 'folders') return card(entry);
            const [name, names] = entry;
            return <section key={name}>
              <footer><FolderIcon /><strong>{name}</strong><span>× {names.length}</span>
                <button className="ai-main" disabled={busy} onClick={() => confirm(name, names)}>{t('Aprobar y crear', 'Approve and create')}</button>
              </footer>
              <div className="ai-grid">{names.map(card)}</div>
            </section>;
          })}
        </div>
      </div>
    </Dialog>
    <Dialog open={!!zoom} onClose={() => setZoom('')} maxWidth="lg">
      {zoom && <img style={{ maxHeight: '85vh', objectFit: 'contain', maxWidth: '100%', cursor: 'zoom-out' }} src={imageUrl(zoom)} alt={zoom} onClick={() => setZoom('')} />}
    </Dialog>
    <Dialog open={!!edit} onClose={() => setEdit('')} fullWidth>
      {edit && <div style={{ padding: 24 }}>
        <img src={imageUrl(edit)} alt={edit} style={{ width: '100%', height: 220, objectFit: 'contain', marginBottom: 20 }} />
        <Autocomplete options={anchors} onChange={(_, value) => value && assign(edit, value)}
          renderInput={params => <TextField {...params} autoFocus label={t('Buscar archivo de destino', 'Find target archive')} />} />
      </div>}
    </Dialog>
  </ThemeProvider>;
}
