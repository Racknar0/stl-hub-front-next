// El mismo navegador conserva su grupo durante todo el experimento, sin otra cookie.
// La mezcla final distribuye también identificadores que solo cambian en el sufijo.
export function guestRegistrationVariant(anonId) {
  if (typeof anonId !== 'string' || !/^[\w-]{8,64}$/.test(anonId)) return null;
  let hash = 0x811c9dc5;
  for (const char of 'guest_registration_v1:' + anonId) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) & 1 ? 'B' : 'A';
}

// El título se monta dentro del portal. La misma apertura cuenta una vez aunque
// React repita la conexión del ref o la pestaña vuelva a primer plano.
export function guestRegistrationExposure(variant, assetId, assetPath, track) {
  const id = Number(assetId);
  const reasons = { A: 'guest_a_v1', B: 'guest_b_v1', inline: 'guest_inline_v2' };
  if (!Object.hasOwn(reasons, variant) || !Number.isSafeInteger(id) || id <= 0) return null;
  let sent = false;
  return node => {
    if (!node || sent) return;
    const doc = node.ownerDocument;
    const stop = () => doc.removeEventListener('visibilitychange', record);
    function record() {
      if (sent || doc.hidden || !node.isConnected) return;
      stop();
      sent = true;
      track('guest_registration_view', {
        assetId: id, surface: 'detail', reason: reasons[variant],
        returnTo: assetPath,
      });
    }
    if (doc.hidden) doc.addEventListener('visibilitychange', record);
    else record();
    return stop;
  };
}
