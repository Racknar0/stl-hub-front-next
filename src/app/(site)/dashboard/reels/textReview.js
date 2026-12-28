// El JSON identifica reservas existentes. Solo enviamos textos y la decisión de aprobación.
export function textReview(doc, posts, en = false) {
  const items = doc?.items;
  if (doc?.version !== 1 || !Array.isArray(items) || !items.length || items.length > 1000) {
    throw new Error(en ? 'Invalid text review file' : 'Archivo de revisión de textos inválido');
  }
  const byId = new Map(posts.map(post => [post.id, post]));
  const seen = new Set();
  const edits = items.map(row => {
    const post = byId.get(row?.id);
    const plan = post?.trendInfo?.plan;
    if (!plan || seen.has(post.id) || post.status !== 'PENDING' || post.publishing || post.approved ||
        post.publishedAt || post.textMode !== 'manual' || post.updatedAt !== row.updatedAt ||
        post.originalName !== row.file || post.assetId !== row.assetId || post.language !== row.language ||
        post.platforms?.length !== 1 || post.platforms[0] !== row.platform ||
        !['assetId','platform','accountId','language','day','time'].every(key => plan[key] === row[key]) ||
        Date.parse(post.scheduledAt) !== Date.parse(row.day + 'T' + row.time + ':00-05:00') ||
        Date.parse(post.scheduledAt) <= Date.now()) {
      throw new Error((en ? 'Check reservation, version and filter for #' : 'Revisa la reserva, versión y filtro de #') + row?.id);
    }
    seen.add(post.id);
    const {platform, title, description:caption, hashtags, approve:approved} = row;
    if (typeof approved !== 'boolean' || ![title,caption].every(s => typeof s === 'string' && s.trim() && s === s.trim()) ||
        title.length > 100 || caption.length > ({ pinterest:500, bluesky:250, threads:450, mastodon:350 }[platform] || 2100) ||
        !Array.isArray(hashtags) || hashtags.length > 5 || hashtags.some(t => typeof t !== 'string' || !/^[\p{L}\p{N}_]+$/u.test(t))) {
      throw new Error((en ? 'Check copy and approval for #' : 'Revisa textos y aprobación de #') + post.id);
    }
    const data = { title, caption, hashtags, approved,
      ...(platform === 'youtube' && { youtubeDescription:caption }),
      ...(platform === 'facebook' && { facebookCaption:caption }),
      ...(platform === 'pinterest' && { pinterestTitle:title, pinterestDescription:caption }),
    };
    return { id:post.id, data };
  });
  const summary = approve => {
    const counts = new Map();
    for (const row of items) if (row.approve === approve) counts.set(row.platform, (counts.get(row.platform) || 0) + 1);
    return Array.from(counts, ([name,count]) => name + ' (' + count + ')').join(', ') || '—';
  };
  const days = items.map(row => row.day).sort();
  const question = [
    (en ? 'Update texts for these destinations?' : '¿Actualizar los textos de estos destinos?') + ' (' + items.length + ')',
    new Set(items.map(row => row.file)).size + ' videos · ' + days[0] + ' — ' + days.at(-1) + ' · Bogotá',
    (en ? 'Approve for automatic publishing · ' : 'Aprobar para publicación automática · ') + summary(true),
    (en ? 'Keep on hold · ' : 'Mantener sin aprobar · ') + summary(false),
  ].join('\n');
  return {question, edits:edits.sort((a,b) => Number(a.data.approved) - Number(b.data.approved))};
}
