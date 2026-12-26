// Día de regalos con el que se calculan y se guardan las fichas de modelo.

// El backend elige los regalos a las 0:00. Hasta las 0:10 seguimos en el día anterior
// para no guardar durante 24 h una ficha leída justo antes de esa elección.
const MARGIN_MS = 10 * 60 * 1000;

/** Día de regalos vigente, "YYYY-MM-DD" en hora local (la misma que usa el backend). */
export function freebieDay(now = new Date()) {
  const d = new Date(now.getTime() - MARGIN_MS);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Segundos que faltan para que empiece el siguiente día de regalos (mínimo 60). */
export function secondsToNextFreebieDay(now = new Date()) {
  const d = new Date(now.getTime() - MARGIN_MS);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return Math.max(60, Math.ceil((next - d) / 1000));
}
