// Seguimiento de intentos de pago (PayPal / MercadoPago).
// Todo es "fire and forget": si falla, el flujo de pago sigue igual.
import HttpService from '@/services/HttpService';
import { getConversionContext } from '@/helpers/commerce';
import { getTrackingFromMiddlewareCookie } from '@/helpers/attributionCookie';

const http = new HttpService();
const MP_ATTEMPT_KEY = 'stlhub_mp_attempt';

export function paymentContext(assetPath = null) {
  try {
    return { ...getConversionContext(assetPath), tracking: getTrackingFromMiddlewareCookie('last') };
  } catch {
    return {};
  }
}

// Crea el intento cuando el usuario elige el método. Devuelve el id o null.
export async function startPaymentAttempt(provider, planId, assetPath = null, recoveryFromAttemptId = null) {
  try {
    const res = await http.postData('payments/attempts', {
      provider, planId, ...paymentContext(assetPath),
      ...(recoveryFromAttemptId && { recoveryFromAttemptId }),
    }, { timeout: 8000, silent: true });
    return res?.data?.attemptId || null;
  } catch {
    return null;
  }
}

export function trackPaymentAttemptEvent(attemptId, type, { detail = null, data = null } = {}) {
  if (!attemptId) return Promise.resolve();
  return http
    .postData(`payments/attempts/${attemptId}/events`, { type, detail, data })
    .catch(() => {});
}

// Espera una promesa como máximo `ms` milisegundos (para no frenar el pago).
export function withTimeout(promise, ms, fallback = null) {
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export function rememberMercadoPagoAttempt(attemptId, preferenceId) {
  try {
    sessionStorage.setItem(MP_ATTEMPT_KEY, JSON.stringify({ attemptId, preferenceId, at: Date.now() }));
  } catch {}
}

export function readMercadoPagoAttempt() {
  try {
    const raw = sessionStorage.getItem(MP_ATTEMPT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
