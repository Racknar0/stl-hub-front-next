import React, { useState, useRef, useEffect } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import { API, mediaUrl, validSelection, validateFiles } from './schedule';

export function Panel({ title, close, busy, children, en }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="vh-panel" aria-label={title} ref={ref} onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
      <header>
        <h3>{title}</h3>
        <button type="button" disabled={busy} onClick={close} aria-label={en ? 'Close' : 'Cerrar'}><CloseIcon fontSize="small" /></button>
      </header>
      <div className="vh-panel-body">{children}</div>
    </dialog>
  );
}

export function ScheduleSettings({ config, en, busy, run, http }) {
  const [time, setTime] = useState(config.time);
  const [enabled, setEnabled] = useState(config.enabled);
  const save = () => {
    const question = enabled
      ? (en ? 'Enable daily automatic publishing starting at ' : '¿Activar la publicación automática diaria a partir de ') + time +
        (en ? ' Bogotá time? Due slots may start immediately.' : ' de Bogotá? Los turnos vencidos podrían empezar de inmediato.')
      : (en ? 'Pause automatic publishing? Ongoing uploads may still finish.' : '¿Pausar la publicación automática? Las subidas en curso pueden terminar.');
    if (!confirm(question)) return;
    run('settings', async () => {
      await http.putData(API, 'daily-time', { enabled, time });
      return en ? 'Schedule saved.' : 'Horario guardado.';
    });
  };
  return (
    <>
      <label className="vh-toggle">
        <input type="checkbox" checked={enabled} disabled={busy} onChange={e => setEnabled(e.target.checked)} />
        {en ? 'Publish automatically' : 'Publicar automáticamente'}
      </label>
      <label>{en ? 'First slot in Bogotá' : 'Primer turno en Bogotá'}
        <input type="time" min="00:00" max="19:59" disabled={busy} value={time} onChange={e => setTime(e.target.value)} />
      </label>
      <p>{en ? 'The other channels follow 2 and 4 hours later. The first slot must start by 19:59.' :
        'Los otros canales salen 2 y 4 horas después. El primer turno debe comenzar a más tardar a las 19:59.'}</p>
      <button type="button" className="vh-primary" onClick={save}
        disabled={busy || !time || time > '19:59' || (time === config.time && enabled === config.enabled)}>
        {en ? 'Save schedule' : 'Guardar horario'}
      </button>
    </>
  );
}

export function Upload({ music, http, run, en, busy }) {
  const [files, setFiles] = useState([]);
  const [completed, setCompleted] = useState(0);
  const error = validateFiles(files, en, music);
  const upload = () => {
    run('upload', async () => {
      let received = 0;
      for (const file of files) {
        const form = new FormData();
        form.append('files', file);
        try {
          const response = await http.postFormData(API + (music ? '/music' : '/clean'), form);
          if (!Number.isInteger(response.data?.count)) throw new Error(en ? 'Missing confirmation' : 'Falta confirmación');
          received += response.data.count;
          setCompleted(n => n + 1);
          setFiles(pending => pending.slice(1));
        } catch (e) {
          throw new Error(file.name + ' · ' + (e.response?.data?.error || e.message));
        }
      }
      return (en ? 'Files accepted · ' : 'Archivos aceptados · ') + received;
    });
  };
  return (
    <>
      <p>{music
        ? en ? 'Only the 17 approved tracks are accepted. MP3 up to 10 MB each.' : 'Solo se admiten las 17 pistas aprobadas. MP3 de hasta 10 MB cada uno.'
        : en ? 'Use ID.mp4 or ID-10s.mp4. H.264, 1080 × 1920, 24 fps, 10 s, up to 30 MB each. New clips require a YouTube premiere, plus a Facebook premiere for Facebook compilations.' :
          'Usa ID.mp4 o ID-10s.mp4. H.264, 1080 × 1920, 24 fps, 10 s, hasta 30 MB por archivo. Los cortes requieren el estreno en YouTube y también en Facebook para las recopilaciones de esa red.'}</p>
      <input type="file" multiple disabled={busy} accept={music ? '.mp3' : '.mp4'} aria-label={music ? 'MP3' : 'MP4'}
        onChange={e => { setFiles([...e.target.files]); setCompleted(0); e.target.value = ''; }} />
      {!!error && <div className="vh-error" role="alert">{error}</div>}
      {!!files.length && <div className="vh-files">{files.map((file,i) =>
        <div key={i}>{file.name} · {(file.size / 1048576).toFixed(1)} MB</div>)}</div>}
      <span>{en ? 'Uploading files does not approve publications.' : 'Subir archivos no aprueba publicaciones.'}</span>
      {completed > 0 && <span role="status">{en ? 'Processed' : 'Procesados'} · {completed} / {completed + files.length}</span>}
      <button type="button" className="vh-primary" disabled={busy || !files.length || !!error} onClick={upload}>
        {en ? 'Upload files' : 'Subir archivos'} · {files.length}
      </button>
    </>
  );
}

export function RenderForm({ http, run, en, busy, status, models, channel }) {
  const [channelName, setChannel] = useState(channel || status.kpis?.channelToday || '');
  const [language, setLanguage] = useState(channelName === 'Ozaru_art' ? 'es' : 'en');
  const [hero, setHero] = useState('');
  const [draft, setDraft] = useState(null);
  const [copied, setCopied] = useState(false);
  const params = { channelName, language, heroId: hero ? Number(hero) : null };
  const reset = (fn, value) => {
    if (draft && !confirm(en ? 'Discard the current texts and selection?' : '¿Descartar los textos y la selección actuales?')) return;
    setDraft(null);
    setCopied(false);
    if (fn === setChannel) setLanguage(value === 'Ozaru_art' ? 'es' : 'en');
    fn(value);
  };
  const prepare = () => {
    if (draft && !confirm(en ? 'Replace your edited texts?' : '¿Reemplazar los textos editados?')) return;
    run('metadata', async () => {
      const { data } = await http.postData(API + '/regenerate-metadata', params);
      if (!data?.title || !data.description || !validSelection(data.selectionIds)) {
        throw new Error(en ? 'A selection of 18 to 24 models is required.' : 'Se requiere una selección de 18 a 24 modelos.');
      }
      setDraft({ ...data, tags:(data.tags || []).join(', ') });
      setCopied(false);
    }, false);
  };
  const edit = key => e => { setDraft({ ...draft, [key]:e.target.value }); setCopied(false); };
  const generate = () => {
    const prompt = en ? 'Render for review without publishing?' : '¿Generar para revisión sin publicar?';
    if (!confirm([prompt,channelName, draft.title].join('\n'))) return;
    run('generate', async () => {
      const { data } = await http.postData(API + '/generate', {
        ...params, render:true, selectionIds:draft.selectionIds,
        title:draft.title.trim(), description:draft.description.trim(),
        tags: [...new Set(draft.tags.split(',').map(s => s.trim()).filter(Boolean))],
      });
      if (data.started) return en ? 'Rendering on the server. Check the history for progress.' : 'Montaje iniciado. Sigue el progreso en el historial.';
      if (!data.compilation) throw new Error(en ? 'Could not confirm the render.' : 'No se pudo confirmar el montaje.');
      return en ? 'Compilation ready for review.' : 'Recopilación lista para revisar.';
    });
  };
  const names = [...new Set([...(status.channels || []).map(c => c.name), ...(status.v2?.slots || []).map(s => s.channel)].filter(Boolean))];
  const selected = hero && models.find(m => String(m.id) === hero);
  return (
    <>
      <fieldset className="vh-fields" disabled={busy}>
        <label>{en ? 'Channel' : 'Canal'}
          <select value={channelName} onChange={e => reset(setChannel, e.target.value)}>
            <option value="">—</option>
            {names.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>{en ? 'Language' : 'Idioma'}
          <select value={language} onChange={e => reset(setLanguage, e.target.value)}>
            <option value="es">Español</option><option value="en">English</option>
          </select>
        </label>
        <label className="vh-wide">{en ? 'Opening model' : 'Modelo de apertura'}
          <select value={hero} onChange={e => reset(setHero, e.target.value)}>
            <option value="">{en ? 'Automatic selection' : 'Selección automática'}</option>
            {models.map(m => <option key={m.id} value={m.id}>#{m.assetId || m.id} · {m.title}</option>)}
          </select>
        </label>
        {selected?.videoPath && <video controls playsInline key={selected.videoPath} preload="metadata" src={mediaUrl(selected.videoPath)} />}
        <button type="button" className="vh-wide" onClick={prepare} disabled={!names.includes(channelName)}>
          {draft ? (en ? 'Refresh selection and texts' : 'Actualizar selección y textos') : (en ? 'Prepare selection and texts' : 'Preparar selección y textos')}
        </button>
        {draft && <>
          <label className="vh-wide">{en ? 'Title' : 'Título'} · {draft.title.length}/100
            <input maxLength={100} value={draft.title} onChange={edit('title')} />
          </label>
          <label className="vh-wide">{en ? 'Description' : 'Descripción'} · {draft.description.length}/5000
            <textarea rows={7} maxLength={5000} value={draft.description} onChange={edit('description')} />
          </label>
          <label className="vh-wide">{en ? 'Tags separated by commas' : 'Etiquetas separadas por comas'}
            <textarea rows={2} value={draft.tags} onChange={edit('tags')} />
          </label>
          <details className="vh-wide">
            <summary>{en ? 'Selected models' : 'Modelos seleccionados'} · {draft.selectionIds.length} · {en ? '10 s outro' : 'Cierre de 10 s'}</summary>
            {draft.selectionIds.map((id,i) => {
              const model = models.find(m => m.id === id);
              const stamp = draft.timestamps?.[i];
              return <p key={id}>{stamp?.time || (i+1)} · {stamp?.title || model?.title || '#' + id}</p>;
            })}
          </details>
          <button type="button" onClick={() => run('copy', async () => { await navigator.clipboard.writeText(draft.description); setCopied(true); },false)}>
            {copied ? (en ? 'Copied' : 'Copiado') : (en ? 'Copy description' : 'Copiar descripción')}
          </button>
          <button type="button" className="vh-primary" disabled={!draft.title.trim() || !draft.description.trim() ||
            draft.title.length > 100 || draft.description.length > 5000 || !!status.v2?.busy} onClick={generate}>
            {en ? 'Render for review' : 'Generar para revisar'}
          </button>
        </>}
      </fieldset>
      <p>{en ? 'This action creates a review copy. It does not publish or change the automatic schedule.' :
        'Esta acción crea una copia para revisar. No publica ni modifica los turnos automáticos.'}</p>
    </>
  );
}
