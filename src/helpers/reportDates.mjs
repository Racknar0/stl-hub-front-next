export const FIRST_REPORT_DATE = '2025-09-01'
export const reportPeriods = [
  ['today', 'Hoy', 'Today'], ['yesterday', 'Ayer', 'Yesterday'],
  ['3', 'Últimos 3 días', 'Last 3 days'], ['7', 'Últimos 7 días', 'Last 7 days'],
  ['15', 'Últimos 15 días', 'Last 15 days'], ['30', 'Últimos 30 días', 'Last 30 days'],
  ['month', 'Este mes', 'This month'], ['90', 'Últimos 90 días', 'Last 90 days'],
  ['365', 'Últimos 365 días', 'Last 365 days'], ['all', 'Histórico', 'All time'],
  ['custom', 'Rango personalizado', 'Custom range'],
]

const DAY = 86400000
const dayString = ms => new Date(ms).toISOString().slice(0, 10)

export function bogotaToday(now = new Date()) {
  return dayString(+now - 5 * 3600000)
}

export function validDates(from, to, today = bogotaToday()) {
  const valid = s => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
    const ms = Date.parse(s + 'T00:00:00Z')
    return Number.isFinite(ms) && dayString(ms) === s
  }
  return valid(from) && valid(to) && from >= FIRST_REPORT_DATE && from <= to && to <= today
}

export function dateWindow(period, now = new Date()) {
  const today = bogotaToday(now)
  const back = days => dayString(Date.parse(today + 'T00:00:00Z') - days * DAY)
  if (period === 'yesterday') return { period, from: back(1), to: back(1) }
  if (period === 'month') return { period, from: today.slice(0, 7) + '-01', to: today }
  if (period === 'all') return { period, from: FIRST_REPORT_DATE, to: today }
  if (period === 'today') return { period, from: today, to: today }
  if (!['2', '3', '7', '15', '30', '90', '365'].includes(period)) throw new RangeError('Invalid report period')
  return { period, from: back(Number(period) - 1), to: today }
}

export function readDates(params, now = new Date()) {
  const period = params.get('period') || '30'
  if (period === 'custom') {
    const from = params.get('from')
    const to = params.get('to')
    return validDates(from, to, bogotaToday(now)) ? { period, from, to } : null
  }
  return dateWindow(reportPeriods.some(([key]) => key === period) ? period : '30', now)
}

export function reportHref(tab, view, dates) {
  const query = new URLSearchParams({ tab, period: dates.period })
  if (view) query.set('view', view)
  if (dates.period === 'custom') {
    query.set('from', dates.from)
    query.set('to', dates.to)
  }
  return '/dashboard/inteligencia-comercial?' + query.toString()
}

const tabDefaults = { overview: '15', traffic: 'today', funnel: 'today', models: 'today' }
const chartDefaults = {
  traffic: '15', 'user-registrations': '15', 'traffic-sources': 'today',
  'visitors-vs-sessions': '15', 'top-pages': 'today', 'downloads-timeseries': '15',
  'top-downloads': '15', 'freebie-rolls': '30',
}

export function periodKey(userId, kind, id) {
  return userId && 'commerce.period.v1.' + userId + '.' + kind + '.' + id
}

export function loadPeriod(key) {
  if (!key) return null
  try { return JSON.parse(window.localStorage.getItem(key)) } catch { return null }
}

export function rememberPeriod(key, dates) {
  if (!key) return
  // Los atajos deben avanzar con el calendario. Solo se fijan fechas elegidas a mano.
  const choice = dates.period === 'custom' ? dates : { period: dates.period }
  try { window.localStorage.setItem(key, JSON.stringify(choice)) } catch { /* Navegación privada */ }
}

function restorePeriod(saved, now, allowTwoDays = false) {
  if (saved?.period === 'custom') return validDates(saved.from, saved.to, bogotaToday(now)) ? saved : null
  if ((allowTwoDays && saved?.period === '2') || reportPeriods.some(([id]) => id === saved?.period)) {
    return dateWindow(saved.period, now)
  }
  return null
}

export function tabDates(tab, params, saved, now = new Date()) {
  if (params.has('period')) return readDates(params, now)
  return restorePeriod(saved, now) || dateWindow(tabDefaults[tab] || '30', now)
}

export function chartDates(id, dates, saved, now = new Date()) {
  // Los regalos se contabilizan por día UTC y el resto en Bogotá.
  const clock = id === 'freebie-rolls' ? new Date(+now + 5 * 3600000) : now
  const preferred = restorePeriod(saved, clock, true)
  if (preferred) return preferred
  if (dates && chartDefaults[id]) return dateWindow(chartDefaults[id], clock)
  if (dates) return dates
  return dateWindow(['traffic', 'user-registrations', 'downloads-timeseries', 'plan-clicks',
    'visitors-vs-sessions', 'freebie-rolls', 'short-link-clicks'].includes(id) ? '15' : '7', clock)
}
