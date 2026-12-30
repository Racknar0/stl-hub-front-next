// El valor, la moneda y el identificador vienen de la respuesta de captura.
// Visitar /payment-success directamente o recargarla no constituye una compra.
const KEY = 'stl_purchase_receipt';
const MAX_AGE = 10 * 60 * 1000;

function purchaseEvent(receipt) {
  const { id, value, currency } = receipt;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(id)) return null;
  if (!Number.isFinite(value) || value <= 0 || !/^[A-Z]{3}$/.test(currency)) return null;
  const sale = { transaction_id: id, value, currency };
  return { event: 'purchase', ...sale, event_id: id, ecommerce: { ...sale } };
}

export function rememberPurchase(data, send) {
  if (!data?.success || data.alreadyProcessed || data.sandbox === true) return;
  const id = data.capture?.status === 'COMPLETED' ? data.capture.id
    : data.status === 'COMPLETED' ? data.paymentId : null;
  const receipt = {
    id: String(id || ''), value: Number(data.amount),
    currency: String(data.currency || '').toUpperCase(), at: Date.now(),
  };
  const event = purchaseEvent(receipt);
  if (!event) return;
  try {
    if (sessionStorage.getItem(KEY + '_sent') !== receipt.id) {
      sessionStorage.setItem(KEY, JSON.stringify(receipt));
    }
  } catch {
    // Si el almacenamiento está bloqueado intentamos enviar antes del redirect.
    try { send(event); } catch {}
  }
}

export function sendPendingPurchase(send) {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    sessionStorage.removeItem(KEY);
    const receipt = JSON.parse(raw);
    const age = Date.now() - receipt.at;
    if (!Number.isFinite(age) || age < 0 || age > MAX_AGE) return;
    const event = purchaseEvent(receipt);
    if (!event || sessionStorage.getItem(KEY + '_sent') === receipt.id) return;
    send(event);
    sessionStorage.setItem(KEY + '_sent', receipt.id);
  } catch {
    // Los errores de analítica no deben interrumpir la pantalla de confirmación.
  }
}
