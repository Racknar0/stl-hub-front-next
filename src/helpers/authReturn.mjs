// Solo se admite una ficha del catálogo. No se arrastran etiquetas de campaña.
export function assetReturnTo(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\/(?:en\/)?asset\/)([^/?#]+)\/?(?:[?#].*)?$/);
  if (!match) return null;
  try {
    const slug = decodeURIComponent(match[2]);
    return /^[\p{L}\p{N}_-]{1,191}$/u.test(slug)
      ? match[1] + encodeURIComponent(slug)
      : null;
  } catch {
    return null;
  }
}

export function safeReturnTo(value) {
  // Destinos que ya usan el acceso desde el juego, la cuenta y soporte.
  if (typeof value === 'string' && /^\/(?:en\/)?(?:freebies|account|soporte(?:\?[^#\\\s]+)?)$/.test(value)) {
    return value;
  }
  return assetReturnTo(value);
}

export function authHref(path, returnTo) {
  const target = safeReturnTo(returnTo);
  return target ? `${path}?returnTo=${encodeURIComponent(target)}` : path;
}

// El correo de activación puede abrirse en otra pestaña sin returnTo.
// Solo se recupera una vez para la sesión de la misma cuenta.
const pendingKey = 'registration.pendingAsset';
const lifetime = 24 * 60 * 60 * 1000;

export function rememberActivationAsset(userId, returnTo) {
  const asset = assetReturnTo(returnTo);
  try {
    if (!asset || !userId) {
      window.localStorage.removeItem(pendingKey);
      return;
    }
    window.localStorage.setItem(pendingKey, JSON.stringify({ userId, asset, expires: Date.now() + lifetime }));
  } catch { /* El registro también funciona sin almacenamiento local. */ }
}

export function takeActivationAsset(userId) {
  try {
    const pending = JSON.parse(window.localStorage.getItem(pendingKey));
    if (!pending) return null;
    window.localStorage.removeItem(pendingKey);
    if (userId && pending.userId === userId && pending.expires > Date.now()) {
      return assetReturnTo(pending.asset);
    }
  } catch { /* El enlace de activación también funciona en una sesión privada. */ }
  return null;
}
