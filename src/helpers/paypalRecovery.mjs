import { assetReturnTo } from './authReturn.mjs';
import { PLAN_TERMS } from './publicPlans.mjs';
import { captureOutcome } from '../components/common/PaypalButton/paypalCheckout.mjs';

// Solo conserva una referencia para consultar en el servidor. Nunca autoriza un pago.
const key = userId => 'stl.paypal.pending.v1.' + userId;
const memory = new Map();

export function paymentReference({ userId, planId, assetPath, orderID, attemptId, captureRequested, total }) {
  if (!userId || !PLAN_TERMS.some(plan => plan.id === planId) ||
    typeof orderID !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(orderID)) return null;
  return {
    userId: String(userId), planId, orderID, assetPath: assetReturnTo(assetPath),
    attemptId: Number.isSafeInteger(attemptId) && attemptId > 0 ? attemptId : null,
    total: Number.isFinite(total) && total > 0 ? total : null,
    captureRequested: captureRequested === true,
  };
}

export function pendingPayPal(userId) {
  if (!userId) return null;
  const name = key(userId);
  let item;
  try { item = JSON.parse(localStorage.getItem(name)); }
  catch { item = memory.get(name); }
  item ??= memory.get(name);
  return item?.userId === String(userId) ? paymentReference(item) : null;
}

export function holdPayPal(input) {
  const item = paymentReference(input);
  if (!item) return null;
  const existing = pendingPayPal(item.userId);
  if (existing && existing.orderID !== item.orderID) return existing;
  const name = key(item.userId);
  if (existing?.captureRequested) item.captureRequested = true;
  try {
    localStorage.setItem(name, JSON.stringify(item));
    memory.delete(name);
  } catch { memory.set(name, item); }
  return item;
}

export function clearPayPal(userId, orderID) {
  const item = pendingPayPal(userId);
  if (!item || item.orderID !== orderID) return;
  const name = key(userId);
  memory.delete(name);
  try { localStorage.removeItem(name); } catch { /* Navegación privada. */ }
}

export function recoveryResult(reference, data) {
  if (!reference?.orderID || !data || data.orderID !== reference.orderID ||
    data.planId !== reference.planId ||
    (reference.attemptId && data.attemptId && data.attemptId !== reference.attemptId)) return 'review';
  const state = captureOutcome(data, reference.orderID, reference.planId, reference.captureRequested);
  if (state === 'completed') return 'paid';
  return state === 'pending' && data.status !== 'PENDING' ? 'review' : state;
}
