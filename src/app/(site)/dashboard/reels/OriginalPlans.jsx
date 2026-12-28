import React from 'react';

const keyOf = (platform, accountId) => JSON.stringify([platform, accountId]);

export function belongsTo(post, selected) {
  if (!selected) return true;
  const plan = post.trendInfo?.plan;
  if (plan) return selected === keyOf(plan.platform, plan.accountId);
  const [platform, account] = JSON.parse(selected);
  if (post.results?.[platform + ':' + account]?.id) return true;
  const field = { youtube:'youtubeChannels', facebook:'facebookPages', instagram:'instagramAccounts' }[platform];
  if (!post.platforms?.includes(platform)) return false;
  return Array.isArray(post[field]) ? post[field].includes(account) : post.status !== 'PUBLISHED' || !!post.results?.[platform]?.id;
}

export function connectionLabels(connection, posts = [], coverage = []) {
  const channels = new Map();
  const add = (platform, id, label) => {
    if (!id) return;
    const key = keyOf(platform, id);
    if (!channels.has(key)) channels.set(key, { key, platform, label:label || id });
  };
  const lists = { youtube:connection?.youtube?.channels, instagram:connection?.instagram?.accounts,
    facebook:connection?.facebook?.pages, threads:connection?.threads?.accounts };
  for (const [platform, accounts] of Object.entries(lists)) {
    for (const account of accounts || []) add(platform, account.id, account.title || account.username || account.name);
  }
  for (const platform of ['pinterest','mastodon','bluesky','tumblr']) {
    const account = platform === 'pinterest' ? connection?.pinterest : connection?.[platform]?.account;
    const field = { pinterest:'username', bluesky:'did', tumblr:'uuid', mastodon:'acct' }[platform];
    if (account) add(platform, account[field], account.username || account.blog || account.name || account.handle || account.acct);
  }
  for (const p of posts) {
    const plan = p.trendInfo?.plan;
    if (plan) add(plan.platform,plan.accountId);
  }
  for (const item of coverage) {
    if (item.accountId === '*' || !item.accountId) continue;
    add(item.platform,item.accountId);
    channels.get(keyOf(item.platform,item.accountId)).stats = item;
  }
  return channels;
}

export function ChannelStrip({ stats, connection, posts, selected, select, en }) {
  const channels = connectionLabels(connection, posts, stats.coverage || []);
  for (const channel of channels.values()) {
    const legacy = stats.coverage?.find(item => item.platform === channel.platform && item.accountId === '*');
    if (!legacy || !stats.today) continue;
    const dates = new Set([...(legacy.coveredDates || []), ...(channel.stats?.coveredDates || [])]);
    const review = new Set([...(legacy.reviewDates || []), ...(channel.stats?.reviewDates || [])]);
    const cursor = new Date(stats.today + 'T00:00:00Z');
    let days = 0;
    while (dates.has(cursor.toISOString().slice(0,10))) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      days++;
    }
    channel.stats = { days, review:review.size, nextGap:cursor.toISOString().slice(0,10) };
  }
  return (
    <div className="rl-account-filter">
      <select aria-label={en ? 'Filter by account' : 'Filtrar por cuenta'} value={selected} onChange={e => select(e.target.value)}>
        <option value="">{en ? 'All accounts' : 'Todas las cuentas'} ({channels.size})</option>
        {[...channels.values()].map(({key,platform,label,stats:entry}) => {
          const n = entry?.days || 0;
          const gap = entry?.nextGap || stats.today;
          const days = n + ' ' + (n === 1 ? (en ? 'day' : 'día') : (en ? 'days' : 'días'));
          return <option key={key} value={key}>
            {platform + ' · ' + label + ' — ' + days + ' · ' + (entry?.review || 0) +
              (en ? ' to review · First gap ' : ' por revisar · Primer hueco ') + (gap?.split('-').reverse().join('/') || '—')}
          </option>;
        })}
      </select>
      {selected && <button type="button" onClick={() => select('')}>{en ? 'Clear' : 'Quitar filtro'}</button>}
    </div>
  );
}

export function PlanTools({ post, form, en, update, readOnly, blocked, dirty, coverUrl, coverAction }) {
  const { plan, review, coverJob } = post.trendInfo;
  const addSuggestion = () => {
    const patch = { hashtags:[...form.hashtags,review.tag] };
    if (plan.platform === 'youtube') patch.youtubeDescription = form.youtubeDescription.trimEnd() + ' #' + review.tag;
    update(patch);
  };
  const channelCover = ['instagram','youtube'].includes(plan.platform);
  return (
    <section className="rl-plan-tools">
      <div className="rl-cover-row">
        {coverUrl && <a href={coverUrl} target="_blank" rel="noreferrer" className="rl-cover-image" aria-label={en ? 'Open cover' : 'Abrir portada'} style={{backgroundImage:'url("' + coverUrl + '")'}} />}
        <div>
          <strong>{en ? 'Thumbnail' : 'Miniatura'}</strong>
          <p>{plan.frameMs != null ? (en ? 'Frame at ' : 'Fotograma en ') + plan.frameMs / 1000 + ' s' :
            plan.platform === 'pinterest' ? (en ? 'Video frame at 1 s' : 'Fotograma del vídeo en 1 s') :
            !channelCover ? (en ? 'Selected by the platform. No image is sent.' : 'La elige la red. No se envía una imagen.') :
            plan.cover ? (en ? 'Custom cover · ' : 'Personalizada · ') + plan.platform : (en ? 'Platform default' : 'Automática de la red')}</p>
          {!readOnly && channelCover && <div className="rl-cover-actions">
            <label className="pr-btn ghost">{en ? 'Select JPG or PNG' : 'Elegir JPG o PNG'}
              <input type="file" hidden accept="image/jpeg,image/png" disabled={blocked || dirty}
                onChange={e => { const file = e.target.files[0]; if (file) coverAction(file); e.target.value = ''; }} />
            </label>
            {(plan.cover || plan.frameMs != null) && <button type="button" className="pr-btn ghost" disabled={blocked || dirty}
              onClick={() => { if (confirm(en ? 'Remove this thumbnail?' : '¿Quitar esta miniatura?')) coverAction(null); }}>{en ? 'Remove' : 'Quitar'}</button>}
          </div>}
          {!readOnly && channelCover && <small>{dirty ? (en ? 'Save your edits first' : 'Guarda primero los cambios') :
            (en ? '9:16 · up to 5 MB. Changes reset approval.' : '9:16 · máximo 5 MB. Cambiarla retira la aprobación.')}</small>}
          {coverJob && <p>{({pending:en ? 'Processing' : 'Procesando',done:en ? 'Sent' : 'Enviada',failed:en ? 'Failed' : 'Falló la miniatura'})[coverJob.state]}
            {coverJob.state === 'failed' && <button type="button" className="pr-btn ghost" disabled={blocked} onClick={() => coverAction('retry')}>{en ? 'Retry cover' : 'Reintentar portada'}</button>}</p>}
        </div>
      </div>
      <label><input type="checkbox" disabled={blocked || readOnly} checked={!!form.hybrid} onChange={e => update({ hybrid:e.target.checked })} /> {en ? 'Suggest a related tag 3 h before posting' : 'Sugerir una etiqueta relacionada 3 h antes de publicar'}</label>
      {form.hybrid && <p>{en ? 'The original text stays unless you accept and save an edit.' : 'Se conserva el texto base si no aceptas y guardas una mejora.'}</p>}
      {form.hybrid && review?.state === 'suggested' && !readOnly && <button type="button" className="pr-btn ghost" disabled={blocked || dirty || form.hashtags.length >= 5}
        onClick={addSuggestion}>{en ? 'Add' : 'Añadir'} #{review.tag}</button>}
      {form.hybrid && review?.state === 'unrelated' && <small>{en ? 'No relevant tag found' : 'Sin coincidencias relevantes'}</small>}
      {form.hybrid && review?.state === 'failed' && <small>{en ? 'Lookup failed. Text kept.' : 'Falló la consulta. Se mantuvo el texto.'}</small>}
    </section>
  );
}
