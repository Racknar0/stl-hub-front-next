import { assetReturnTo } from './authReturn.mjs';

// La intención pertenece a la pestaña, la cuenta y la orden concreta.
// Una visita a la página de éxito nunca confirma una compra por sí sola.
const KEY = 'payment.assetReturn';
const CHECKOUT_TTL = 2 * 60 * 60 * 1000;
const CONFIRMED_TTL = 10 * 60 * 1000;

function read() {
  try {
    const item = JSON.parse(sessionStorage.getItem(KEY));
    const age = Date.now() - item?.at;
    if (Number.isFinite(age) && age >= 0 && age <= (item.confirmed ? CONFIRMED_TTL : CHECKOUT_TTL)) {
      return item;
    }
    sessionStorage.removeItem(KEY);
  } catch { /* Sin almacenamiento sigue disponible el flujo normal. */ }
  return null;
}

export function rememberPaymentAsset(provider, checkoutId, userId, assetPath) {
  try {
    sessionStorage.removeItem(KEY);
    if (!checkoutId || !userId) return;
    sessionStorage.setItem(KEY, JSON.stringify({
      provider, checkoutId: String(checkoutId), userId: String(userId),
      asset: assetReturnTo(assetPath), at: Date.now(), confirmed: false,
    }));
  } catch { /* La navegación nunca debe bloquear un pago. */ }
}

// Usar exclusivamente la respuesta de captura del servidor. Mercado Pago puede
// haber activado la suscripción previamente por webhook y PayPal es idempotente.
export function confirmPaymentAsset(provider, checkoutId, data) {
  const item = read();
  if (!item || item.confirmed || item.provider !== provider || item.checkoutId !== String(checkoutId)) return;
  if (data?.success !== true) return;
  const confirmed = provider === 'paypal'
    ? data.alreadyProcessed === true || (data.capture?.status === 'COMPLETED' && data.capture.id === item.checkoutId)
    : provider === 'mercadopago' && data.status === 'COMPLETED' && !!data.paymentId;
  if (!confirmed) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...item, confirmed: true, at: Date.now() }));
  } catch { /* Se conserva el destino normal. */ }
}

export function confirmedPayment(userId) {
  const item = read();
  if (!userId || item?.confirmed !== true || item.userId !== String(userId)) return null;
  return { ...item, asset: assetReturnTo(item.asset) };
}

// No consumir en el primer render ni mientras el perfil siga sin actualizarse.
export function takePaymentReturn(userId, payment, subscription) {
  if (subscription?.status !== 'ACTIVE') return null;
  const current = confirmedPayment(userId);
  if (!current || current.checkoutId !== payment?.checkoutId || current.provider !== payment.provider) return null;
  try {
    sessionStorage.removeItem(KEY);
    return current;
  } catch {
    return null;
  }
}
