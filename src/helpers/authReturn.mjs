import { PLAN_TERMS } from './publicPlans.mjs';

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
  return assetReturnTo(value) || plansReturnTo(value);
}

export function authHref(path, returnTo) {
  const target = safeReturnTo(returnTo);
  return target ? `${path}?returnTo=${encodeURIComponent(target)}` : path;
}

// La compra solo hereda una ficha explícita, nunca la última que se visitó.
export function plansHref(isEn, assetPath, selectedPlanId) {
  const path = isEn ? '/en/suscripcion' : '/suscripcion';
  const query = new URLSearchParams();
  if (PLAN_TERMS.some(term => term.id === selectedPlanId)) query.set('plan', selectedPlanId);
  const asset = assetReturnTo(assetPath);
  if (asset) query.set('returnTo', asset);
  const params = query.toString();
  return params ? `${path}?${params}` : path;
}

export function plansReturnTo(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^\/(en\/)?suscripcion(?:\?([^#]+))?$/);
  if (!match) return null;
  const query = new URLSearchParams(match[2]);
  // Al reconstruir se descartan claves ajenas, repeticiones y destinos anidados.
  const target = plansHref(Boolean(match[1]), query.get('returnTo'), query.get('plan'));
  return target === value ? target : null;
}

export function registrationReturnTo(value, giftRedeemed = false) {
  const plans = plansReturnTo(value);
  if (!plans) return assetReturnTo(value);
  // Con días de regalo ya tiene acceso al modelo, sin pasar por el cobro.
  if (giftRedeemed) return assetReturnTo(new URLSearchParams(plans.split('?')[1]).get('returnTo'));
  return plans;
}

// El correo de activación puede abrirse en otra pestaña sin returnTo.
// Solo se recupera una vez para la sesión de la misma cuenta.
const pendingKey = 'registration.pendingAsset';
const lifetime = 24 * 60 * 60 * 1000;

export function rememberActivationAsset(userId, returnTo, giftRedeemed = false) {
  const asset = registrationReturnTo(returnTo, giftRedeemed);
  try {
    if (!asset || !userId) {
      window.localStorage.removeItem(pendingKey);
      return;
    }
    window.localStorage.setItem(pendingKey, JSON.stringify({ userId, asset, expires: Date.now() + lifetime }));
  } catch { /* El registro también funciona sin almacenamiento local. */ }
}

export function takeActivationAsset(userId, giftRedeemed = false) {
  try {
    const pending = JSON.parse(window.localStorage.getItem(pendingKey));
    if (!pending) return null;
    window.localStorage.removeItem(pendingKey);
    if (userId && pending.userId === userId && pending.expires > Date.now()) {
      return registrationReturnTo(pending.asset, giftRedeemed);
    }
  } catch { /* El enlace de activación también funciona en una sesión privada. */ }
  return null;
}
