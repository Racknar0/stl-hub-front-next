"use client"
import React, { useEffect, useState, useMemo } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'
import HttpService from '@/services/HttpService'
import './TrafficCharts.scss'
import Help from '@/components/dashboard/DashboardHelp'
import Link from 'next/link'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import useStore from '@/store/useStore'
import { chartDates, loadPeriod, periodKey, rememberPeriod, dateWindow, validDates, FIRST_REPORT_DATE } from '@/helpers/reportDates.mjs'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Title,
  Tooltip,
  Legend
)

// Etiquetas asociadas a los enlaces, independientes del origen real de cada acceso.
const SHORT_LINK_SOURCES = {
  youtube_horizontal: 'Videos horizontales',
  facebook: 'Comentario de Facebook',
  youtube_short: 'Shorts de YouTube',
  threads: 'Threads',
  bluesky: 'Bluesky',
  tumblr: 'Tumblr',
  mastodon: 'Mastodon',
  instagram_bio: 'Bio de Instagram',
}

const CHART_TITLES = {
  traffic: 'Evolución del tráfico',
  'user-registrations': 'Nuevos registros',
  'traffic-sources': 'Origen de las visitas',
  'downloads-timeseries': 'Descargas y búsquedas',
  'plan-clicks': 'Interés en los planes',
  'freebie-rolls': 'Tiradas de freebies',
  'short-link-clicks': 'Accesos al enlace corto',
  'sales-revenue': 'Ingresos por pasarela',
  'top-searches': 'Búsquedas más frecuentes',
  'top-downloads': 'Modelos más descargados',
  'visitors-vs-sessions': 'Visitantes y sesiones',
  'top-pages': 'Páginas más visitadas',
}

const ENGLISH_TITLES = {
  traffic: 'Traffic over time', 'user-registrations': 'New sign-ups', 'traffic-sources': 'Traffic sources',
  'downloads-timeseries': 'Downloads and searches', 'plan-clicks': 'Plan interest',
  'freebie-rolls': 'Freebie rolls', 'short-link-clicks': 'Short link accesses',
  'sales-revenue': 'Revenue by provider', 'top-searches': 'Most frequent searches',
  'top-downloads': 'Most downloaded models', 'visitors-vs-sessions': 'Visitors and sessions',
  'top-pages': 'Most viewed pages',
}

function chartWindow(period, utc, now = new Date()) {
  // Los regalos se contabilizan por día UTC. dateWindow calcula días de Bogotá (UTC−5).
  return dateWindow(period, utc ? new Date(+now + 5 * 3600000) : now)
}

function formatLabel(date, granularity) {
  if (!date) return ''
  if (granularity === 'hour') return date.slice(11, 16)
  const [year, month, day] = date.split('-')
  const name = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][Number(month) - 1]
  if (granularity === 'month') return name + ' ' + year
  return (granularity === 'week' ? 'Sem ' : '') + Number(day) + ' ' + name
}

function bucketDate(date, granularity) {
  if (granularity === 'month') return date.slice(0, 7) + '-01'
  if (granularity !== 'week') return date
  const day = new Date(date + 'T00:00:00Z')
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7)
  return day.toISOString().slice(0, 10)
}

// El servidor ya filtró en Bogotá. Avanzar las etiquetas en UTC evita aplicar
// otra vez el huso del navegador. Solo se rellenan huecos dentro del rango.
function calendarSeries({ series = [], granularity = 'day' }, from, to) {
  if (granularity === 'hour') return series.filter(({ date }) => date.slice(0, 10) >= from && date.slice(0, 10) <= to)
  const rows = new Map(series.map(row => [row.date, row]))
  const cursor = new Date(bucketDate(from, granularity) + 'T00:00:00Z')
  const end = Date.parse(to + 'T00:00:00Z')
  const result = []
  while (+cursor <= end) {
    const date = cursor.toISOString().slice(0, 10)
    result.push(rows.get(date) || {
      date, pv: 0, sessions: 0, visitors: 0, count: 0, searchCount: 0,
      total: 0, '1m': 0, '3m': 0, '6m': 0, '12m': 0,
    })
    if (granularity === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    else cursor.setUTCDate(cursor.getUTCDate() + (granularity === 'week' ? 7 : 1))
  }
  return result
}

const chartColors = {
  pv: { border: '#4facfe', bg: 'rgba(79,172,254,0.15)' },
  sessions: { border: '#00f2fe', bg: 'rgba(0,242,254,0.15)' },
  visitors: { border: '#ff0844', bg: 'rgba(255,8,68,0.15)' },
  registrations: { border: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
  downloads: { border: '#38bdf8', bg: 'rgba(56,189,248,0.15)' },
  searches: { border: '#ec4899', bg: 'rgba(236,72,153,0.15)' },
}

const REGISTRATION_SOURCES = {
  google: { label: 'Google', color: '#34d399' },
  pinterest: { label: 'Pinterest', color: '#f43f5e' },
  tiktok: { label: 'TikTok', color: '#2dd4bf' },
  facebook: { label: 'Facebook', color: '#60a5fa' },
  meta: { label: 'Meta', color: '#818cf8' },
  instagram: { label: 'Instagram', color: '#c084fc' },
  bing: { label: 'Bing', color: '#22d3ee' },
  youtube: { label: 'YouTube', color: '#fb7185' },
  telegram: { label: 'Telegram', color: '#38bdf8' },
  direct: { label: 'Directo', color: '#a78bfa' },
  other: { label: 'Otro', color: '#f59e0b' },
  unknown: { label: 'Sin identificar', color: '#94a3b8' },
}

function registrationSourceChart(payload, from, to, totalBuckets = []) {
  if (!Array.isArray(payload.sourceSeries) || !Array.isArray(payload.sourceTotals)) return null
  const granularity = payload.granularity || 'day'
  const groupedPeriod = ['week', 'month'].includes(granularity)
  const dailyRows = payload.sourceSeries.filter(row => row.date >= from && row.date <= to)
  const groupedDays = new Map()
  if (groupedPeriod) for (const day of dailyRows) {
    const key = bucketDate(day.date, granularity)
    const channels = groupedDays.get(key) || {}
    for (const [source, count] of Object.entries(day.channels)) channels[source] = (channels[source] || 0) + Number(count)
    groupedDays.set(key, channels)
  }
  const days = groupedPeriod ? totalBuckets.map(bucket => ({ date: bucket.date, channels: groupedDays.get(bucket.date) || {} })) : dailyRows
  const totals = new Map()
  for (const day of days) for (const [source, count] of Object.entries(day.channels)) totals.set(source, (totals.get(source) || 0) + count)
  const leading = [...totals].filter(([source, count]) => count > 0 && !['direct', 'unknown', 'other'].includes(source))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(([source]) => source)
  const grouped = [...totals].filter(([source, count]) => count > 0 && !leading.includes(source) && !['direct', 'unknown'].includes(source)).map(([source]) => source)
  const columns = [...leading.map(source => ({ source, keys: [source] })),
    ...((totals.get('direct') || 0) > 0 ? [{ source: 'direct', keys: ['direct'] }] : []),
    ...(grouped.length ? [{ source: 'other', keys: grouped }] : []),
    ...((totals.get('unknown') || 0) > 0 ? [{ source: 'unknown', keys: ['unknown'] }] : []),
  ]
  return {
    granularity: groupedPeriod ? granularity : 'day',
    labels: days.map(day => formatLabel(day.date, groupedPeriod ? granularity : 'day')),
    dates: days.map(day => day.date),
    totals: days.map(day => Object.values(day.channels).reduce((sum, count) => sum + count, 0)),
    details: days.map(day => Object.entries(day.channels).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])
      .map(([source, count]) => `${REGISTRATION_SOURCES[source]?.label || source}: ${count.toLocaleString('es-CO')}`)),
    datasets: columns.map(({ source, keys }) => ({
      label: REGISTRATION_SOURCES[source]?.label || source,
      data: days.map(day => keys.reduce((sum, key) => sum + (day.channels[key] || 0), 0)),
      backgroundColor: REGISTRATION_SOURCES[source]?.color || '#f59e0b',
      borderColor: 'transparent', borderRadius: 2, maxBarThickness: 28, stack: 'sources',
    })),
  }
}

const commonLineOpts = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: {
      position: 'top',
      labels: { color: 'rgba(255,255,255,0.7)', usePointStyle: true, pointStyle: 'circle', padding: 16, font: { size: 12 } },
    },
    tooltip: {
      backgroundColor: 'rgba(20,20,30,0.95)',
      titleColor: '#fff',
      bodyColor: 'rgba(255,255,255,0.85)',
      borderColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      padding: 12,
      cornerRadius: 8,
    },
  },
  scales: {
    x: {
      ticks: { color: 'rgba(255,255,255,0.5)', maxRotation: 45, font: { size: 11 } },
      grid: { color: 'rgba(255,255,255,0.04)' },
    },
    y: {
      ticks: { color: 'rgba(255,255,255,0.5)', font: { size: 11 } },
      grid: { color: 'rgba(255,255,255,0.06)' },
      beginAtZero: true,
    },
  },
}

const stackedBarOpts = {
  ...commonLineOpts,
  interaction: { mode: 'index', intersect: false },
  scales: {
    ...commonLineOpts.scales,
    x: { ...commonLineOpts.scales.x, stacked: true },
    y: { ...commonLineOpts.scales.y, stacked: true },
  },
}

const barOpts = {
  ...commonLineOpts,
  indexAxis: 'y',
  interaction: { mode: 'nearest', intersect: true },
  plugins: {
    ...commonLineOpts.plugins,
    legend: { display: false },
  },
  scales: {
    x: {
      ticks: { color: 'rgba(255,255,255,0.5)', font: { size: 11 } },
      grid: { color: 'rgba(255,255,255,0.06)' },
      beginAtZero: true,
    },
    y: {
      ticks: { 
        color: 'rgba(255,255,255,0.7)', 
        font: { size: 11 },
        callback: function(value) {
          const label = this.getLabelForValue(value);
          if (typeof label === 'string' && label.length > 20) {
            return label.slice(0, 17) + '...';
          }
          return label;
        }
      },
      grid: { display: false },
    },
  },
}


const CHART_DESCRIPTIONS = {
  'traffic': {
    es: 'Cada vista es una página abierta. Un mismo navegador puede iniciar dos sesiones y abrir cinco páginas. En ese caso verás un visitante, dos sesiones y cinco vistas.',
    en: 'Each view is a page opening. The same browser can start two sessions and open five pages, giving one visitor, two sessions and five views.',
  },
  'top-pages': {
    es: 'Las 50 rutas más vistas durante el período. Una misma persona puede abrir la misma página varias veces. Pasa el cursor por una barra para leer la ruta completa.',
    en: 'The 50 most viewed paths during the period. Repeated views of the same page count. Hover over a bar to see its full path.',
  },
  'visitors-vs-sessions': {
    es: 'Cada punto compara sesiones con identificadores de visitante distintos. Si ves 150 sesiones y 100 visitantes, son 1,5 sesiones por visitante en promedio. Un cambio de navegador puede generar un nuevo identificador.',
    en: 'Each point compares sessions with distinct visitor IDs. 150 sessions and 100 visitors means 1.5 sessions per visitor on average. A browser change can create a new ID.',
  },
  'plan-clicks': {
    es: 'Se cuenta cada clic en elegir un plan, incluso si la misma persona vuelve a pulsarlo. Consulta Intentos de pago en esta misma vista para ver quién llegó a elegir una pasarela.',
    en: 'Each plan selection counts, including repeated clicks. Check Payment attempts in this view to see who reached the provider step.',
  },
  'top-searches': {
    es: 'Consultas ordenadas por frecuencia. Las variantes con distintas mayúsculas o tildes se agrupan. Revisa Sin resultados para encontrar términos que el catálogo no resuelve.',
    en: 'Queries ranked by frequency. Differences in case and accents are grouped. Check No results to see which searches found no matches.',
  },
  'top-downloads': {
    es: 'Solicitudes de descarga por modelo. Un mismo usuario puede pedir más de un enlace. El historial registra la solicitud, aunque la transferencia en MEGA se interrumpa.',
    en: 'Download requests per model. One person can request more than one link. A request can be recorded even if the transfer on MEGA stops.',
  },
  'freebie-rolls': {
    es: 'Cada tirada es una participación para obtener un modelo gratis. Una persona puede hacer varias. Las fechas usan UTC, cinco horas por delante de Bogotá. Reiniciar contadores puede reducir el historial.',
    en: 'Each roll is a chance to get a free model. One person can roll several times. Dates use UTC, five hours ahead of Bogotá. Resetting counters may shorten the history.',
  },
  'short-link-clicks': {
    es: 'Cuenta accesos al enlace corto por día de Bogotá, incluidos los automáticos. La etiqueta indica la red asignada al enlace. No confirma que alguien haya hecho clic dentro de esa red.',
    en: 'Counts short link accesses by Bogotá day, including automated requests. The network is the label assigned to the link. It does not confirm a click on that platform.',
  },
  'sales-revenue': {
    es: 'Suma todos los pagos completados del período por pasarela en pesos colombianos, antes de gastos y comisiones. Incluye los pagos que no caben en la lista de ventas recientes.',
    en: 'All completed payments in this period, grouped by provider in Colombian pesos before expenses and fees. Includes payments beyond the recent sales list.',
  },
  'user-registrations': {
    es: 'Cuentas creadas en cada intervalo según la hora de Bogotá. Total muestra los registros y Por origen los separa por canal. Sin identificar significa que faltó información de procedencia.',
    en: 'Accounts created per interval in Bogotá time. Total shows all sign-ups. By source splits them by channel. Unknown means the source was missing.',
  },
  'downloads-timeseries': {
    es: 'Compara el volumen de búsquedas y las solicitudes de descarga en cada fecha. Una descarga puede venir de un enlace directo, por eso dividir estas dos cifras no mide la conversión del buscador.',
    en: 'Compares searches and download requests by date. A download can come from a direct link, so dividing these figures does not measure search conversion.',
  },
  'traffic-sources': {
    es: 'Cada fila agrupa las visitas por canal. El porcentaje usa las sesiones de ese canal sobre la suma de sesiones de la tabla. Directo también incluye visitas sin una fuente reconocida.',
    en: 'Visits grouped by channel. Each share divides that channel’s sessions by the sum of sessions in the table. Direct can include visits with no recognized source.',
  },
}

function ChartContainer({ id, dates, expandable, fetchFn, renderChart, headerControls }) {
  const utc = id === 'freebie-rolls'
  const en = useResolvedLanguage() === 'en'
  const title = (en ? ENGLISH_TITLES : CHART_TITLES)[id]
  const today = chartWindow('today', utc).to
  const userId = useStore(state => state.userId)
  const storageKey = dates && periodKey(userId, 'chart', id)
  const [selection, setSelection] = useState(() => chartDates(id, dates, loadPeriod(storageKey)))
  const { from, to, period } = selection
  const valid = validDates(from, to, today)
  const [result, setResult] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const loading = valid && result?.selection !== selection
  const data = valid && !loading ? result?.data : null
  const presets = [
    ['today', en ? 'Today' : 'Hoy'], ['yesterday', en ? 'Yesterday' : 'Ayer'],
    ['2', '2D'], ['3', '3D'], ['7', '7D'], ['15', '15D'], ['30', '1M'],
    ['365', en ? '1Y' : '1A'], ['all', en ? 'All' : 'Todos'],
  ]
  if (['month', '90'].includes(period) && period !== dates?.period) {
    presets.unshift([period, period === '90' ? '90D' : en ? 'This month' : 'Este mes'])
  }
  if (dates && !presets.some(([key]) => key === dates.period)) {
    const extra = { custom: en ? 'Selected dates' : 'Rango elegido', month: en ? 'This month' : 'Este mes', '90': '90D' }
    presets.unshift([dates.period, extra[dates.period]])
  }

  const updateDates = next => {
    if (validDates(next.from, next.to, today)) rememberPeriod(storageKey, next)
    setExpanded(false)
    setResult(null)
    setSelection({ ...next })
  }

  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    const { signal } = controller
    fetchFn(selection.from, selection.to, signal).then(response => {
      if (!signal.aborted) setResult({ selection, data: response })
    }).catch(() => {
      if (!signal.aborted) setResult({ selection, failed: true })
    })
    return () => controller.abort()
  }, [selection, valid, fetchFn])

  return (
    <section className={`chart-block chart-block--${id}`} aria-labelledby={`chart-title-${id}`}>
      
      {/* Container header with specific controls */}
      <div className="charts-controls" style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px' }}>
        <div className="chart-heading">
          <h4 id={`chart-title-${id}`}>{title}{utc ? ' · UTC' : ''}</h4>
          <Help label={title} {...CHART_DESCRIPTIONS[id]} />
          {id === 'short-link-clicks' && <Link className="ci-more" href="/dashboard/enlaces-cortos">{en ? 'View links' : 'Ver enlaces'}</Link>}
          {headerControls?.(data)}
        </div>

        <div className="charts-controls-right">
          <div className="preset-btns" role="group" aria-label={title}>
            {presets.map(([key, label]) => {
              const active = key === period && (key !== 'custom' || (from === dates?.from && to === dates?.to))
              return <button
                key={key}
                className={`preset-btn ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => updateDates(key === 'custom' ? dates : chartWindow(key, utc))}
                type="button"
              >
                {label}
              </button>
            })}
          </div>
          <div className="date-range-picker">
            <input type="date" aria-label={(en ? 'Start of ' : 'Inicio de ') + title}
              value={from} onChange={e => updateDates({ from: e.target.value, to, period: 'custom' })}
              className="date-input" aria-invalid={!valid} min={FIRST_REPORT_DATE} max={to || today} />
            <span className="date-separator">→</span>
            <input type="date" aria-label={(en ? 'End of ' : 'Fin de ') + title}
              value={to} onChange={e => updateDates({ from, to: e.target.value, period: 'custom' })}
              className="date-input" aria-invalid={!valid} min={from || FIRST_REPORT_DATE} max={today} />
          </div>
        </div>
      </div>

      {/* Render Area */}
      <div className="chart-canvas-wrap" style={['top-pages', 'top-searches', 'top-downloads'].includes(id) ? { height: 'auto', maxHeight: 'none', minHeight: `${Math.max(450, ((expanded ? data?.labels?.length : Math.min(20, data?.labels?.length || 0)) || 0) * 32)}px`, transition: 'height 0.3s ease' } : {}}>
        {!valid ? (
          <div role="alert" className="chart-empty">{en
            ? 'Choose dates in order between ' + FIRST_REPORT_DATE + ' and ' + today + '.'
            : 'Elige fechas en orden entre ' + FIRST_REPORT_DATE + ' y ' + today + '.'}</div>
        ) : loading ? (
          <div role="status" className="chart-loading"><span className="chart-spinner" />{en ? 'Loading…' : 'Cargando…'}</div>
        ) : result?.failed ? (
          <div role="alert" className="chart-empty">{en ? 'Could not load this period.' : 'No se pudo cargar este período.'}</div>
        ) : !data ? (
          <div role="status" className="chart-empty">{en ? 'No data for this period.' : 'Sin datos para este rango.'}</div>
        ) : (
          renderChart(data, expanded)
        )}
      </div>

      {expandable && data && data.labels?.length > 20 && (
        <div style={{ textAlign: 'center', marginTop: '16px' }}>
          <button 
            type="button"
            onClick={() => setExpanded(!expanded)}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#a78bfa', padding: '8px 16px', borderRadius: '20px', cursor: 'pointer', fontSize: '0.9rem', transition: 'all 0.2s ease' }}
            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
          >
            {expanded ? (en ? '▲ Show less' : '▲ Ver menos') : (en ? '▼ Show more' : '▼ Ver más') + ' (' + data.labels.length + ')'}
          </button>
        </div>
      )}
    </section>
  )
}

// --- Main Component ---
function ChartGroup({ children, ids }) {
  const charts = React.Children.toArray(children)
  return <div className="charts-list">{ids ? ids.map(id => charts.find(chart => chart.props?.id === id)) : charts}</div>
}

export default function TrafficCharts({ ids, dates } = {}) {
  const en = useResolvedLanguage() === 'en'
  const http = useMemo(() => new HttpService(), [])
  const [copiedToast, setCopiedToast] = useState(null)
  const [registrationsView, setRegistrationsView] = useState('total')

  const handleBarClick = (evt, elements, chart) => {
    if (elements && elements.length > 0) {
      const idx = elements[0].index
      const label = chart.data.labels[idx]
      navigator.clipboard.writeText(label)
      setCopiedToast(label)
      setTimeout(() => setCopiedToast(null), 2000)
    }
  }

  const dynamicBarOpts = {
    ...barOpts,
    maintainAspectRatio: false,
    onClick: handleBarClick,
    onHover: (evt, elements) => {
      if (evt.native && evt.native.target) {
        evt.native.target.style.cursor = elements && elements.length ? 'pointer' : 'default'
      }
    }
  }

  // 1. Traffic Fetcher
  const fetchTraffic = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/site-visits/timeseries', { params: { from, to }, signal })
    const tsData = res?.data
    if (!Array.isArray(tsData?.series)) return null
    const filledSeries = calendarSeries(tsData, from, to)
    if (!filledSeries.length) return null

    return {
      labels: filledSeries.map((s) => formatLabel(s.date, tsData.granularity)),
      datasets: [
        { label: 'Vistas de Página', data: filledSeries.map((s) => s.pv), borderColor: chartColors.pv.border, backgroundColor: chartColors.pv.bg, fill: true, tension: 0.35, pointRadius: filledSeries.length > 60 ? 0 : 3, pointHoverRadius: 5 },
        { label: 'Sesiones', data: filledSeries.map((s) => s.sessions), borderColor: chartColors.sessions.border, backgroundColor: chartColors.sessions.bg, fill: true, tension: 0.35, pointRadius: filledSeries.length > 60 ? 0 : 3, pointHoverRadius: 5 },
        { label: 'Visitantes', data: filledSeries.map((s) => s.visitors), borderColor: chartColors.visitors.border, backgroundColor: chartColors.visitors.bg, fill: true, tension: 0.35, pointRadius: filledSeries.length > 60 ? 0 : 3, pointHoverRadius: 5 },
      ]
    }
  }, [http])

  // 2. Visitors vs Sessions Fetcher
  const fetchVisitorsVsSessions = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/site-visits/timeseries', { params: { from, to }, signal })
    const tsData = res?.data
    if (!Array.isArray(tsData?.series)) return null
    const filledSeries = calendarSeries(tsData, from, to)
    if (!filledSeries.length) return null

    return {
      labels: filledSeries.map((s) => formatLabel(s.date, tsData.granularity)),
      datasets: [
        { label: 'Sesiones', data: filledSeries.map((s) => s.sessions), borderColor: chartColors.sessions.border, backgroundColor: chartColors.sessions.bg, fill: true, tension: 0.35, pointRadius: filledSeries.length > 60 ? 0 : 3, pointHoverRadius: 5 },
        { label: 'Visitantes Únicos', data: filledSeries.map((s) => s.visitors), borderColor: chartColors.visitors.border, backgroundColor: chartColors.visitors.bg, fill: true, tension: 0.35, pointRadius: filledSeries.length > 60 ? 0 : 3, pointHoverRadius: 5 },
      ]
    }
  }, [http])

  // 3. Plan Clicks Fetcher
  const fetchPlanClicks = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/plan-clicks/timeseries', { params: { from, to }, signal })
    const planClicksData = res?.data
    if (!Array.isArray(planClicksData?.series)) return null
    const filledSeries = calendarSeries(planClicksData, from, to)
    if (!filledSeries.length) return null

    return {
      labels: filledSeries.map((s) => formatLabel(s.date, planClicksData.granularity)),
      datasets: [
        { type: 'line', label: 'Total', data: filledSeries.map((s) => s.total), borderColor: 'rgba(167,139,250,1)', backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: filledSeries.length > 60 ? 0 : 3, pointHoverRadius: 5 },
        { type: 'bar', label: '30 días', data: filledSeries.map((s) => s['1m']), borderColor: 'transparent', backgroundColor: 'rgba(79,172,254,0.7)', borderRadius: 4 },
        { type: 'bar', label: '90 días', data: filledSeries.map((s) => s['3m']), borderColor: 'transparent', backgroundColor: 'rgba(0,242,254,0.7)', borderRadius: 4 },
        { type: 'bar', label: '180 días', data: filledSeries.map((s) => s['6m']), borderColor: 'transparent', backgroundColor: 'rgba(52,211,153,0.7)', borderRadius: 4 },
        { type: 'bar', label: '365 días', data: filledSeries.map((s) => s['12m']), borderColor: 'transparent', backgroundColor: 'rgba(251,191,36,0.7)', borderRadius: 4 },
      ]
    }
  }, [http])

  const fetchFreebieRolls = React.useCallback(async (from, to, signal) => {
    const response = await http.getRaw('/metrics/freebie-rolls/timeseries', { params: { from, to }, signal })
    const series = response?.data?.series
    if (!series?.length) return null
    return {
      labels: series.map(row => formatLabel(row.date, 'day')),
      participants: series.map(row => Number(row.participants || 0)),
      datasets: [{ label: 'Tiradas', data: series.map(row => Number(row.rolls || 0)), backgroundColor: 'rgba(52,211,153,.65)', borderRadius: 4, maxBarThickness: 28 }],
    }
  }, [http])

  // Accesos por día de Bogotá y etiqueta asignada al enlace corto.
  const fetchShortLinkClicks = React.useCallback(async (from, to, signal) => {
    const response = await http.getRaw('/metrics/short-links/timeseries', { params: { from, to, tz: 'bogota' }, signal })
    const series = response?.data?.series
    if (!series?.length) return null
    return {
      labels: series.map(row => formatLabel(row.date, 'day')),
      bySource: series.map(row => row.bySource || {}),
      datasets: [{ label: en ? 'Short link accesses' : 'Accesos al enlace', data: series.map(row => Number(row.clicks || 0)), backgroundColor: 'rgba(251,146,60,.75)', borderRadius: 4, maxBarThickness: 28 }],
    }
  }, [http, en])

  // 4. Top Pages Fetcher
  const fetchTopPages = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/site-visits/top-pages', { params: { from, to }, signal })
    const topPagesData = res?.data
    if (!topPagesData?.pages?.length) return null
    const pages = topPagesData.pages.slice(0, 50)
    return {
      labels: pages.map((p) => p.path),
      datasets: [{
        label: 'Visitas',
        data: pages.map((p) => p.count),
        backgroundColor: ['rgba(79,172,254,0.7)','rgba(0,242,254,0.7)','rgba(255,8,68,0.6)','rgba(168,85,247,0.6)','rgba(250,204,21,0.6)','rgba(34,197,94,0.6)','rgba(251,146,60,0.6)','rgba(56,189,248,0.6)','rgba(244,114,182,0.6)','rgba(163,230,53,0.6)'],
        borderColor: 'transparent', borderRadius: 4, barThickness: 16
      }]
    }
  }, [http])

  const fetchSales = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/sales', { params: { from, to }, signal })
    const totals = res.data?.providerTotals
    const providers = [
      ['PayPal', 'rgba(59, 130, 246, 0.8)'],
      ['MercadoPago', 'rgba(14, 165, 233, 0.8)'],
      ['Otros', 'rgba(100, 116, 139, 0.8)'],
    ].filter(([name]) => totals?.[name] > 0)
    if (!providers.length) return null
    return {
      labels: providers.map(([name]) => en && name === 'Otros' ? 'Other' : name),
      datasets: [{
        data: providers.map(([name]) => Number(totals[name])),
        backgroundColor: providers.map(([, color]) => color),
        label: en ? 'Revenue (COP)' : 'Ingresos (COP)', borderColor: 'transparent', borderWidth: 0, borderRadius: 4, barThickness: 20
      }]
    }
  }, [http, en])

  // 6. Registrations Fetcher (Ahora usa Timeseries)
  const fetchRegistrations = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/registrations/timeseries', { params: { from, to }, signal })
    const tsData = res?.data
    if (!Array.isArray(tsData?.series)) return null
    const filledSeries = calendarSeries(tsData, from, to)
    if (!filledSeries.length) return null

    return {
      labels: filledSeries.map((s) => formatLabel(s.date, tsData.granularity)),
      sourceChart: registrationSourceChart(tsData, from, to, filledSeries),
      datasets: [
        { 
          type: 'line', 
          label: 'Tendencia', 
          data: filledSeries.map((s) => s.count), 
          borderColor: 'rgba(245,158,11,1)', 
          backgroundColor: 'transparent', 
          borderWidth: 2, 
          tension: 0.3, 
          pointRadius: filledSeries.length > 60 ? 0 : 3, 
          pointHoverRadius: 5 
        },
        {
          type: 'bar',
          label: 'Registros',
          data: filledSeries.map((s) => s.count),
          backgroundColor: 'rgba(245,158,11,0.7)',
          borderColor: 'transparent',
          borderRadius: 4
        }
      ]
    }
  }, [http])

  // 7. Top Searches Fetcher
  const fetchSearches = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/search-insights', { params: { from, to }, signal })
    const queries = res.data?.custom?.topQueries
    if (!queries?.length) return null
    return {
      labels: queries.map((q) => q.query),
      datasets: [{
        label: 'Búsquedas', data: queries.map((q) => q.count),
        backgroundColor: 'rgba(236, 72, 153, 0.7)', borderColor: 'transparent', borderRadius: 4, barThickness: 16
      }]
    }
  }, [http])

  // 8. Top Downloads Fetcher
  const fetchDownloads = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/top-downloads', { params: { from, to }, signal })
    const downloads = res.data?.custom
    if (!downloads?.length) return null
    return {
      labels: downloads.map((d) => d.name.replace(/^STL\s*-\s*/i, '').trim()),
      datasets: [{
        label: 'Descargas', data: downloads.map((d) => d.count),
        backgroundColor: 'rgba(56, 189, 248, 0.7)', borderColor: 'transparent', borderRadius: 4, barThickness: 16
      }]
    }
  }, [http])

  // 9. Downloads Timeseries Fetcher
  const fetchDownloadsTimeseries = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/downloads/timeseries', { params: { from, to }, signal })
    const tsData = res?.data
    if (!Array.isArray(tsData?.series)) return null
    const filledSeries = calendarSeries(tsData, from, to)
    if (!filledSeries.length) return null

    return {
      labels: filledSeries.map((s) => formatLabel(s.date, tsData.granularity)),
      datasets: [
        { 
          label: 'Descargas', 
          data: filledSeries.map((s) => s.count), 
          borderColor: chartColors.downloads.border, 
          backgroundColor: chartColors.downloads.bg, 
          fill: true,
          tension: 0.35, 
          pointRadius: filledSeries.length > 60 ? 0 : 3, 
          pointHoverRadius: 5 
        },
        { 
          label: 'Búsquedas', 
          data: filledSeries.map((s) => s.searchCount || 0), 
          borderColor: chartColors.searches.border, 
          backgroundColor: chartColors.searches.bg, 
          fill: true,
          tension: 0.35, 
          pointRadius: filledSeries.length > 60 ? 0 : 3, 
          pointHoverRadius: 5 
        }
      ]
    }
  }, [http])

  // 10. Traffic Sources Fetcher — returns raw data for custom panel
  const fetchTrafficSources = React.useCallback(async (from, to, signal) => {
    const res = await http.getRaw('/metrics/site-visits/sources', { params: { from, to }, signal })
    const sourcesData = res?.data
    if (!sourcesData?.visits?.length) return null
    // Return raw rows enriched with label/color/icon
    const SOURCE_META = {
      direct:    { label: 'Directo',             icon: '🔗', color: '#4facfe' },
      google:    { label: 'Google (Orgánico)',    icon: '🔍', color: '#34d399' },
      pinterest: { label: 'Pinterest (Orgánico)', icon: '📌', color: '#ec4899' },
      facebook:  { label: 'Facebook (Orgánico)',  icon: '👥', color: '#60a5fa' },
      instagram: { label: 'Instagram (Orgánico)', icon: '📷', color: '#f472b6' },
      telegram:  { label: 'Telegram (Orgánico)',  icon: '✈️',  color: '#38bdf8' },
      youtube:   { label: 'YouTube (Orgánico)',   icon: '▶️',  color: '#f87171' },
      twitter:   { label: 'Twitter/X (Orgánico)', icon: '🐦', color: '#94a3b8' },
      organic:   { label: 'Orgánico (Otro)',       icon: '🌿', color: '#a3e635' },
    }
    const COLORS = ['#4facfe','#f59e0b','#ec4899','#34d399','#a78bfa','#ef4444','#06b6d4','#f97316','#94a3b8']
    const totalSessions = sourcesData.visits.reduce((s, v) => s + Number(v.sessions || 0), 0)
    const rows = sourcesData.visits.map((v, i) => {
      const key = String(v.source || '').toLowerCase()
      const meta = SOURCE_META[key] || { label: v.source, icon: '📊', color: COLORS[i % COLORS.length] }
      const sessions = Number(v.sessions || 0)
      const pct = totalSessions > 0 ? Math.round((sessions / totalSessions) * 100) : 0
      return { ...v, ...meta, sessions, pct }
    })
    return { rows, totalSessions }
  }, [http])


  return (
    <div className="traffic-charts-module">
      {!ids && <div className="charts-controls" style={{ marginBottom: '30px' }}>
        <div className="charts-controls-left">
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '600', color: 'var(--text-color)' }}>
            Métricas Analíticas
          </h3>
        </div>
      </div>}

      <ChartGroup ids={ids}>
        <ChartContainer id="traffic" dates={dates} fetchFn={fetchTraffic} renderChart={(data) => <Line data={data} options={commonLineOpts} />} />
        <ChartContainer id="user-registrations" dates={dates} fetchFn={fetchRegistrations}
          headerControls={data => (
            <div className="registration-view" role="group" aria-label="Vista de nuevos registros">
              <button type="button" aria-pressed={registrationsView === 'total' || !data?.sourceChart} onClick={() => setRegistrationsView('total')}>Total</button>
              <button type="button" aria-pressed={registrationsView === 'sources' && Boolean(data?.sourceChart)} disabled={!data?.sourceChart}
                title={data && !data.sourceChart ? 'El servidor todavía no ofrece el desglose por origen. El total sigue disponible.' : 'Registros según la procedencia guardada'}
                onClick={() => setRegistrationsView('sources')}>Por origen</button>
            </div>
          )}
          renderChart={data => registrationsView === 'sources' && data.sourceChart ? (
            <Bar key="registration-sources" data={data.sourceChart} options={{
              ...stackedBarOpts,
              plugins: {
                ...stackedBarOpts.plugins,
                legend: { ...commonLineOpts.plugins.legend, labels: { ...commonLineOpts.plugins.legend.labels, padding: 9, boxWidth: 7, boxHeight: 7, font: { size: 10 } } },
                tooltip: { ...commonLineOpts.plugins.tooltip, displayColors: false, callbacks: {
                  title: items => {
                    const date = data.sourceChart.dates[items[0]?.dataIndex] || ''
                    return data.sourceChart.granularity === 'week' ? `Semana del ${date}` : data.sourceChart.granularity === 'month' ? `Mes: ${date.slice(0, 7)}` : date
                  },
                  afterTitle: items => `Total: ${(data.sourceChart.totals[items[0]?.dataIndex] || 0).toLocaleString('es-CO')}`,
                  beforeBody: items => data.sourceChart.details[items[0]?.dataIndex] || [],
                  label: () => '',
                } },
              },
              scales: { ...stackedBarOpts.scales, y: { ...stackedBarOpts.scales.y, ticks: { ...stackedBarOpts.scales.y.ticks, precision: 0 }, suggestedMax: 1 } },
            }} />
          ) : <Bar key="registration-total" data={data} options={{ ...commonLineOpts, scales: { ...commonLineOpts.scales, y: { ...commonLineOpts.scales.y, ticks: { ...commonLineOpts.scales.y.ticks, precision: 0 }, suggestedMax: 1 } } }} />}
        />
        
        <ChartContainer id="traffic-sources" dates={dates} fetchFn={fetchTrafficSources} renderChart={(data) => (
          <div className="traffic-sources-panel">
            <dl className="source-summary">
              <div><dt>Sesiones</dt><dd>{Number(data.totalSessions || 0).toLocaleString()}</dd></div>
              <div><dt>Canales</dt><dd>{data.rows.length}</dd></div>
              <div><dt>Principal</dt><dd>{data.rows[0]?.label || '—'}</dd></div>
            </dl>
            <div className="source-table-scroll" role="region" aria-label="Canales de tráfico" tabIndex={0}>

            {/* Header row */}
            <div className="source-table-head" style={{ display: 'grid', gridTemplateColumns: '28px 1fr 100px 80px 80px 54px', gap: '10px', alignItems: 'center', padding: '0 4px 10px 4px', borderBottom: '1px solid rgba(255,255,255,0.07)', marginBottom: '8px' }}>
              <div />
              <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Canal</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'right' }}>Sesiones</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'right' }}>Visitantes</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'right' }}>Visitas</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'right' }}>%</div>
            </div>

            {/* Rows */}
            {data.rows.map((row, i) => (
              <div className="source-table-row" key={row.source} style={{ background: i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'transparent' }}>
                {/* Icon */}
                <div style={{ fontSize: '1.1rem', textAlign: 'center' }}>{row.icon}</div>

                {/* Label + bar */}
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: '600', color: '#e2e8f0', marginBottom: '5px' }}>{row.label}</div>
                  <div style={{ height: '6px', borderRadius: '99px', background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${row.pct}%`, borderRadius: '99px', background: `linear-gradient(90deg, ${row.color}, ${row.color}bb)`, transition: 'width 0.6s ease', minWidth: row.pct > 0 ? '4px' : '0' }} />
                  </div>
                </div>

                {/* Sessions */}
                <div style={{ fontSize: '0.9rem', fontWeight: '600', color: '#cbd5e1', textAlign: 'right' }}>{Number(row.sessions || 0).toLocaleString()}</div>

                {/* Unique Visitors */}
                <div style={{ fontSize: '0.9rem', color: '#94a3b8', textAlign: 'right' }}>{Number(row.uniqueVisitors || 0).toLocaleString()}</div>

                {/* Total count */}
                <div style={{ fontSize: '0.9rem', color: '#64748b', textAlign: 'right' }}>{Number(row.count || 0).toLocaleString()}</div>

                {/* Percentage badge */}
                <div style={{ textAlign: 'right' }}>
                  <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '99px', fontSize: '0.78rem', fontWeight: '700', color: row.color, background: `${row.color}22`, border: `1px solid ${row.color}44` }}>
                    {row.pct}%
                  </span>
                </div>
              </div>
            ))}
            </div>
          </div>
        )} />
        
        <ChartContainer id="downloads-timeseries" dates={dates} fetchFn={fetchDownloadsTimeseries} renderChart={(data) => <Line data={data} options={commonLineOpts} />} />

        <ChartContainer id="plan-clicks" dates={dates} fetchFn={fetchPlanClicks} renderChart={(data) => <Bar data={data} options={stackedBarOpts} />} />
        <ChartContainer id="freebie-rolls" dates={dates} fetchFn={fetchFreebieRolls} renderChart={data => (
          <Bar data={data} options={{
            ...commonLineOpts,
            plugins: { ...commonLineOpts.plugins, legend: { display: false }, tooltip: { ...commonLineOpts.plugins.tooltip, callbacks: { afterLabel: context => `${data.participants[context.dataIndex] || 0} usuarios participantes` } } },
            scales: { ...commonLineOpts.scales, y: { ...commonLineOpts.scales.y, ticks: { ...commonLineOpts.scales.y.ticks, precision: 0 } } },
          }} />
        )} />

        <ChartContainer id="short-link-clicks" dates={dates} fetchFn={fetchShortLinkClicks} renderChart={data => (
          <Bar data={data} options={{
            ...commonLineOpts,
            plugins: { ...commonLineOpts.plugins, tooltip: { ...commonLineOpts.plugins.tooltip, callbacks: {
              label: context => `${context.dataset.label}: ${context.raw}`,
              afterLabel: context => Object.entries(data.bySource[context.dataIndex] || {})
                .sort((a, b) => b[1] - a[1])
                .map(([source, n]) => (en ? 'Tag · ' : 'Etiqueta · ') + (SHORT_LINK_SOURCES[source] || source) + ' · ' + n),
              footer: () => en
                ? ['May include automated accesses.', 'A tag does not confirm a click on the network.']
                : ['Puede incluir accesos automáticos.', 'La etiqueta no confirma un clic en la red.'],
            } } },
            scales: { ...commonLineOpts.scales, y: { ...commonLineOpts.scales.y, ticks: { ...commonLineOpts.scales.y.ticks, precision: 0 }, suggestedMax: 1 } },
          }} />
        )} />
        <ChartContainer id="visitors-vs-sessions" dates={dates} fetchFn={fetchVisitorsVsSessions} renderChart={(data) => <Line data={data} options={commonLineOpts} />} />

        
        <ChartContainer 
          id="top-searches" 
          dates={dates}
          expandable={true} 
          fetchFn={fetchSearches} 
          renderChart={(data, expanded) => {
            const limit = expanded ? data.labels.length : 20;
            const limitedData = {
              ...data,
              labels: data.labels.slice(0, limit),
              datasets: data.datasets.map(d => ({ ...d, data: d.data.slice(0, limit) }))
            };
            return <Bar data={limitedData} options={dynamicBarOpts} />
          }} 
        />
        
        <ChartContainer 
          id="top-downloads" 
          dates={dates}
          expandable={true}
          fetchFn={fetchDownloads} 
          renderChart={(data, expanded) => {
            const limit = expanded ? data.labels.length : 20;
            const limitedData = {
              ...data,
              labels: data.labels.slice(0, limit),
              datasets: data.datasets.map(d => ({ ...d, data: d.data.slice(0, limit) }))
            };
            return <Bar data={limitedData} options={dynamicBarOpts} />
          }} 
        />
        
        <ChartContainer
          id="top-pages" 
          dates={dates}
          expandable={true}
          fetchFn={fetchTopPages} 
          renderChart={(data, expanded) => {
            const limit = expanded ? data.labels.length : 20;
            const limitedData = {
              ...data,
              labels: data.labels.slice(0, limit),
              datasets: data.datasets.map(d => ({ ...d, data: d.data.slice(0, limit) }))
            };
            return <Bar data={limitedData} options={dynamicBarOpts} />
          }} 
        />
        <ChartContainer id="sales-revenue" dates={dates} fetchFn={fetchSales} renderChart={(data) => (
          <Bar data={data} options={{
            ...barOpts,
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              ...barOpts.plugins,
              tooltip: { callbacks: { label: context => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(context.raw) || 0) } },
            },
            scales: { ...barOpts.scales, x: { ...barOpts.scales.x, ticks: { color: '#94a3b8', font: { size: 10 }, callback: value => new Intl.NumberFormat('es-CO', { notation: 'compact', style: 'currency', currency: 'COP', maximumFractionDigits: 1 }).format(value) } } },
          }} />
        )} />
      </ChartGroup>

      {copiedToast && (
        <div style={{
          position: 'fixed', bottom: '30px', left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(52, 211, 153, 0.95)', color: '#0f172a', padding: '12px 24px',
          borderRadius: '30px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.3)',
          zIndex: 9999, fontWeight: '700', fontSize: '1rem',
          display: 'flex', alignItems: 'center', gap: '8px',
          backdropFilter: 'blur(4px)'
        }}>
          <span style={{ fontSize: '1.2rem' }}>✓</span> ¡Copiado! {copiedToast.length > 25 ? copiedToast.substring(0, 25) + '...' : copiedToast}
        </div>
      )}
    </div>
  )
}
