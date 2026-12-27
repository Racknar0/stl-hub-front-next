const TIME_ZONE = 'America/Bogota'
const CHART_MONTHS = 6

export const formatCop = (value) => new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
}).format(Number(value || 0))

/** Año y mes en hora de Colombia: '2026-12' */
const monthKey = (date) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: TIME_ZONE })
  .format(date).slice(0, 7)

/** Los fijos cuentan durante toda su vigencia; los puntuales, solo en su mes. */
export const isActiveIn = (expense, month) => (expense.recurring
  ? expense.startMonth <= month && (!expense.endMonth || expense.endMonth >= month)
  : expense.startMonth === month)

/** Ventas y gastos de cada uno de los últimos meses; los meses sin datos quedan en 0. */
export const buildMonths = (sales, expenses, now = new Date()) => {
  const [year, month] = monthKey(now).split('-').map(Number)
  const months = Array.from({ length: CHART_MONTHS }, (_, i) => {
    const date = new Date(Date.UTC(year, month - CHART_MONTHS + i, 1))
    const key = date.toISOString().slice(0, 7)
    const name = (style) => new Intl.DateTimeFormat('es-CO', { month: style, timeZone: 'UTC' }).format(date).replace('.', '')
    return {
      key,
      label: name('short'),
      longLabel: `${name('long')} ${date.getUTCFullYear()}`,
      total: 0,
      count: 0,
      expenses: expenses.filter((e) => isActiveIn(e, key)).reduce((sum, e) => sum + Number(e.amountCop || 0), 0),
    }
  })
  const byKey = new Map(months.map((m) => [m.key, m]))
  sales.forEach((sale) => {
    const date = new Date(sale.createdAt || sale.date)
    const entry = Number.isNaN(date.getTime()) ? null : byKey.get(monthKey(date))
    if (!entry) return
    entry.total += Number(sale.amountCop || 0)
    entry.count += 1
  })
  return months
}

/** 95.400 → '95 mil'; para que quepa debajo de cada barra */
const shortCop = (value) => {
  if (value >= 1e6) return `${(value / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`
  if (value >= 1000) return `${Math.round(value / 1000)} mil`
  return String(Math.round(value))
}

/** Cuánto falta o sobra frente a los gastos; vacío si ese mes no tiene gastos. */
export const balanceLabel = ({ total, expenses }) => {
  if (!expenses) return ''
  const diff = Math.round(total - expenses)
  if (diff === 0) return 'en ceros'
  return diff > 0 ? `+${shortCop(diff)}` : `faltan ${shortCop(-diff)}`
}
