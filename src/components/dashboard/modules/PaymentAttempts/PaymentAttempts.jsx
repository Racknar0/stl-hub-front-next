'use client'

import React from 'react'
import './PaymentAttempts.scss'
import HttpService from '@/services/HttpService'
import Help from '@/components/dashboard/DashboardHelp'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import UserDetailModal from '../UserDetailModal/UserDetailModal'
import {
  FUNNEL_LABELS,
  OUTCOMES,
  eventText,
  funnelStages,
  isChargedUnsaved,
  methodText,
  outcomeOf,
  reasonText,
} from './paymentAttemptLabels'

const RANGES = ['today', 'yesterday', '3', '7', '30', '90']
const PROVIDERS = [
  { value: '', label: 'Todas' },
  { value: 'MERCADOPAGO', label: 'MercadoPago' },
  { value: 'PAYPAL', label: 'PayPal' },
]
const PROVIDER_LABEL = { MERCADOPAGO: 'MercadoPago', PAYPAL: 'PayPal' }
const STATUS_HELP = {
  '': {
    es: 'Incluye también devoluciones, disputas y contracargos. Como estos estados aparecen solo en la lista, la suma de las otras tarjetas puede ser menor que el total.',
    en: 'Includes refunds, disputes and chargebacks. These statuses appear only in the list, so the other cards can add up to less than the total.',
  },
  APPROVED: {
    es: 'La conversión divide los intentos con estado aprobado entre todos los intentos cargados. Por ejemplo, 3 pagos de 10 intentos dan un 30 %.',
    en: 'Conversion divides attempts currently marked approved by all loaded attempts. For example, 3 payments out of 10 attempts give 30%.',
  },
  REJECTED: {
    es: 'La pasarela informó un rechazo. Abre el intento para consultar la razón disponible, como fondos insuficientes o una restricción del banco.',
    en: 'The payment provider reported a decline. Open the attempt to check any reason provided, such as insufficient funds or a bank restriction.',
  },
  PENDING: {
    es: 'El pago espera confirmación de la pasarela. Sigue pendiente después de una hora y se muestra una alerta si el intento supera las 24 horas.',
    en: 'The provider has yet to confirm the payment. It stays pending after one hour and triggers an alert if the attempt is over 24 hours old.',
  },
  ABANDONED: {
    es: 'Pasó al menos una hora desde el inicio y el intento sigue abierto o cancelado. Es una estimación. La persona pudo pagar en otro intento.',
    en: 'At least one hour has passed since the attempt started and it is still open or canceled. This is an estimate. The person may have paid on another attempt.',
  },
  ERROR: {
    es: 'Hubo un fallo al crear o confirmar el pago. «Cobrado · revisar» indica que PayPal cobró pero falló la activación. Verifica la suscripción antes de pedir otro pago.',
    en: 'Payment creation or confirmation failed. “Cobrado · revisar” means PayPal charged the buyer but activation failed. Check the subscription before requesting another payment.',
  },
  IN_PROGRESS: {
    es: 'Intentos recientes que siguen abiertos, incluso si se cerró la ventana o se canceló el proceso. Tras una hora desde el inicio pueden pasar a abandonados.',
    en: 'Recent attempts that remain open, including closed windows and cancellations. They may count as abandoned one hour after they started.',
  },
}

const timeZone = 'America/Bogota'
const attemptDates = (period, dates) => {
  if (dates?.period === period) return { from: dates.from, to: dates.to }
  const today = Date.now() - 5 * 3600000
  const ago = days => new Date(today - days * 86400000).toISOString().slice(0, 10)
  if (period === 'yesterday') return { from: ago(1), to: ago(1) }
  return { from: ago(period === 'today' ? 0 : Number(period) - 1), to: ago(0) }
}

const fmtDate = (iso) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString([], { day: '2-digit', month: 'short', timeZone })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone })}`
}
const fmtTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone })
const fmtMoney = (amount, currency) => (amount ? `${currency || ''} ${Number(amount).toLocaleString('es-CO', { maximumFractionDigits: 2 })}`.trim() : '—')
const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0)

function buildFunnel(items) {
  const counts = FUNNEL_LABELS.map(() => 0)
  for (const a of items) funnelStages(a).forEach((reached, i) => { if (reached) counts[i] += 1 })
  return counts
}

function buildAlerts(items) {
  const now = Date.now()
  const alerts = []
  const charged = items.filter(isChargedUnsaved)
  if (charged.length) {
    alerts.push({ tone: 'bad', text: `${charged.length} pago(s) de PayPal se cobraron pero falló activar la suscripción. Revisa a mano: ${charged.map((a) => a.email || `#${a.id}`).join(', ')}` })
  }
  const ourErrors = items.filter((a) => outcomeOf(a) === 'ERROR' && !isChargedUnsaved(a))
  if (ourErrors.length) alerts.push({ tone: 'bad', text: `${ourErrors.length} intento(s) con error (orden que no se creó o confirmación que falló).` })
  const oldPending = items.filter((a) => outcomeOf(a) === 'PENDING' && now - new Date(a.createdAt).getTime() > 24 * 3600e3)
  if (oldPending.length) alerts.push({ tone: 'wait', text: `${oldPending.length} pago(s) pendiente(s) hace más de 24 h (PSE o efectivo sin confirmar).` })
  const rejectedByUser = new Map()
  for (const a of items) {
    if (outcomeOf(a) !== 'REJECTED' || !a.userId) continue
    rejectedByUser.set(a.userId, (rejectedByUser.get(a.userId) || 0) + 1)
  }
  const repeat = [...rejectedByUser.values()].filter((n) => n >= 2).length
  if (repeat) alerts.push({ tone: 'wait', text: `${repeat} usuario(s) con 2 o más rechazos: quizá necesitan ayuda u otro medio de pago.` })
  return alerts
}

const PaymentAttempts = ({ dates }) => {
  const http = React.useMemo(() => new HttpService(), [])
  const en = useResolvedLanguage() === 'en'
  const [period, setPeriod] = React.useState(dates?.period || '30')
  const periods = dates && !RANGES.includes(dates.period) ? [...RANGES, dates.period] : RANGES
  const rangeLabel = key => ({
    today: en ? 'Today' : 'Hoy', yesterday: en ? 'Yesterday' : 'Ayer',
    custom: en ? 'Custom' : 'Rango', month: en ? 'This month' : 'Este mes', all: en ? 'All time' : 'Histórico',
  })[key] || key + (en ? ' days' : ' días')
  const request = React.useRef(null)
  const [provider, setProvider] = React.useState('')
  const [outcomeFilter, setOutcomeFilter] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(null)
  const [items, setItems] = React.useState([])
  const [expanded, setExpanded] = React.useState(null)
  const [selectedUserId, setSelectedUserId] = React.useState(null)

  const load = React.useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError(null)
    setItems([])
    setExpanded(null)
    try {
      const params = { ...attemptDates(period, dates), limit: 500, provider: provider || undefined }
      const res = await http.getRaw('/payments/attempts', { params, signal: controller.signal })
      if (!controller.signal.aborted) setItems(res?.data?.items || [])
    } catch (e) {
      if (controller.signal.aborted) return
      console.error('PaymentAttempts fetch error', e)
      setError('No se pudieron cargar los intentos de pago.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [http, period, dates, provider])

  React.useEffect(() => {
    load()
    return () => request.current?.abort()
  }, [load])

  const counts = React.useMemo(() => {
    const c = {}
    for (const a of items) { const o = outcomeOf(a); c[o] = (c[o] || 0) + 1 }
    return c
  }, [items])

  const funnels = React.useMemo(() => {
    const groups = provider ? [provider] : ['MERCADOPAGO', 'PAYPAL']
    return groups.map((p) => ({ provider: p, counts: buildFunnel(items.filter((a) => a.provider === p)) }))
  }, [items, provider])

  const alerts = React.useMemo(() => buildAlerts(items), [items])
  const visible = outcomeFilter ? items.filter((a) => outcomeOf(a) === outcomeFilter) : items
  const total = items.length
  const paid = counts.APPROVED || 0

  const kpis = [
    { key: '', label: 'Intentos', value: total },
    { key: 'APPROVED', label: 'Pagados', value: paid, tone: 'ok', sub: `${pct(paid, total)}% de conversión` },
    { key: 'REJECTED', label: 'Rechazados', value: counts.REJECTED || 0, tone: 'bad' },
    { key: 'PENDING', label: 'Pendientes', value: counts.PENDING || 0, tone: 'wait' },
    { key: 'ABANDONED', label: 'Abandonaron', value: counts.ABANDONED || 0, tone: 'gone' },
    { key: 'ERROR', label: 'Errores', value: counts.ERROR || 0, tone: 'bad' },
    { key: 'IN_PROGRESS', label: 'En curso (<1 h)', value: counts.IN_PROGRESS || 0, tone: 'info' },
  ]

  return (
    <section className="payment-attempts">
      <header className="pa-header">
        <div>
          <h3>Intentos de pago<Help label="Intentos de pago"
            es="Se analizan hasta los 500 intentos más recientes iniciados en el rango y la pasarela elegidos. Una persona puede generar varios. Las tarjetas de estado solo filtran la lista."
            en="Uses up to the 500 most recent attempts started within the selected dates and provider. One person can make several attempts. Status cards filter only the list." /></h3>
          <p>Cada vez que alguien elige PayPal o MercadoPago: hasta dónde llegó y por qué no terminó.</p>
        </div>
        <div className="pa-controls">
          <div className="pa-seg" role="group" aria-label={en ? 'Date range' : 'Rango'} style={{ flexWrap: 'wrap' }}>
            {periods.map((key) => (
              <button key={key} type="button" aria-pressed={period === key} className={period === key ? 'is-active' : ''} onClick={() => setPeriod(key)}>{rangeLabel(key)}</button>
            ))}
          </div>
          <div className="pa-seg" role="group" aria-label="Pasarela">
            {PROVIDERS.map((p) => (
              <button key={p.value} type="button" className={provider === p.value ? 'is-active' : ''} onClick={() => setProvider(p.value)}>{p.label}</button>
            ))}
          </div>
          <button type="button" className="pa-refresh" onClick={load} disabled={loading}>{loading ? 'Cargando…' : 'Actualizar'}</button>
        </div>
      </header>

      {error && <div className="pa-alert bad">{error}</div>}
      {total === 500 && <div className="pa-alert wait">{en
        ? 'This report shows up to 500 recent attempts. Narrow the dates or choose a provider to check earlier attempts.'
        : 'Este informe muestra los 500 intentos más recientes. Acorta el rango o elige una pasarela para consultar intentos anteriores.'}</div>}

      <div className="pa-kpis">
        {kpis.map((k) => (
          <div key={k.label} className="pa-kpi-wrap">
            <button
              type="button"
              className={`pa-kpi ${k.tone || ''} ${outcomeFilter === k.key ? 'is-active' : ''}`}
              onClick={() => setOutcomeFilter(outcomeFilter === k.key ? '' : k.key)}
              title="Filtrar la lista"
            >
              <span className="pa-kpi-label">{k.label}</span>
              <span className="pa-kpi-value">{loading ? '…' : k.value}</span>
              {k.sub && <span className="pa-kpi-sub">{k.sub}</span>}
            </button>
            <Help label={k.label} {...STATUS_HELP[k.key]} />
          </div>
        ))}
      </div>

      {alerts.length > 0 && (
        <div className="pa-alerts">
          {alerts.map((a, i) => <div key={i} className={`pa-alert ${a.tone}`}>{a.text}</div>)}
        </div>
      )}

      <div className="pa-funnels">
        {funnels.map((f) => (
          <div key={f.provider} className="pa-funnel">
            <h4>Embudo {PROVIDER_LABEL[f.provider]}<Help label={`Embudo ${PROVIDER_LABEL[f.provider]}`}
              es="Cada barra cuenta intentos que alcanzaron esa etapa según los eventos registrados. El número rojo indica cuántos menos hay que en el paso anterior. «Pagado» incluye cobros luego devueltos, disputados o con contracargo."
              en="Each bar counts attempts that reached that stage based on recorded events. Red numbers show the drop from the previous stage. Paid includes payments later refunded, disputed or charged back." /></h4>
            {FUNNEL_LABELS.map((label, i) => {
              const n = f.counts[i]
              const base = f.counts[0]
              const prev = i > 0 ? f.counts[i - 1] : n
              return (
                <div key={label} className="pa-funnel-row">
                  <span className="pa-funnel-label">{label}</span>
                  <div className="pa-funnel-track">
                    <div className={`pa-funnel-bar ${i === FUNNEL_LABELS.length - 1 ? 'ok' : ''}`} style={{ width: `${base ? Math.max((n / base) * 100, n ? 2 : 0) : 0}%` }} />
                  </div>
                  <span className="pa-funnel-num">{n}</span>
                  <span className="pa-funnel-drop">{i > 0 && prev > n ? `−${prev - n}` : ''}</span>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <div className="pa-list">
        <div className="pa-list-head">
          <h4>Intentos {outcomeFilter ? `· ${OUTCOMES[outcomeFilter]?.label || ''}` : ''}<Help label="Intentos"
            es="Abre una fila para ver el orden de los eventos y quién informó cada paso. El importe corresponde al plan elegido. Solo el estado del pago indica si se confirmó el cobro."
            en="Open a row to see the sequence of events and who reported each step. The amount is for the chosen plan. Check the payment status to see if the charge was confirmed." /></h4>
          <span>{visible.length} de {total}</span>
        </div>
        {!loading && visible.length === 0 && <div className="pa-empty">No hay intentos en este rango.</div>}
        <ul>
          {visible.map((a) => {
            const outcome = outcomeOf(a)
            const o = OUTCOMES[outcome]
            const isOpen = expanded === a.id
            return (
              <li key={a.id} className={isOpen ? 'is-open' : ''}>
                <button type="button" className="pa-row" onClick={() => setExpanded(isOpen ? null : a.id)} aria-expanded={isOpen}>
                  <span className="pa-col-date">{fmtDate(a.createdAt)}</span>
                  <span className="pa-col-user">
                    <strong>{a.email || 'sin correo'}</strong>
                    <small>{PROVIDER_LABEL[a.provider]} · plan {a.planId} · {fmtMoney(a.amount, a.currency)}</small>
                  </span>
                  <span className={`pa-pill ${o.tone}`}>{isChargedUnsaved(a) ? 'Cobrado · revisar' : o.label}</span>
                  <span className="pa-col-reason">{reasonText(a)}</span>
                </button>
                {isOpen && (
                  <div className="pa-detail">
                    <div className="pa-meta">
                      <span>Intento #{a.id}</span>
                      {methodText(a.paymentMethod) && <span>Medio: {methodText(a.paymentMethod)}</span>}
                      {a.deviceType && <span>Dispositivo: {a.deviceType}</span>}
                      {(a.utmSource || a.utmCampaign) && <span>Origen: {[a.utmSource, a.utmCampaign].filter(Boolean).join(' / ')}</span>}
                      {a.externalPaymentId && <span>ID pago: {a.externalPaymentId}</span>}
                      {a.userId && (
                        <button type="button" className="pa-link" onClick={() => setSelectedUserId(a.userId)}>Ver usuario</button>
                      )}
                    </div>
                    <ol className="pa-timeline">
                      {(a.events || []).map((ev) => {
                        const t = eventText(ev)
                        const tone = ev.status === 'ERROR' || ev.status === 'REJECTED' || ['rejected', 'declined'].includes(String(ev.status).toLowerCase()) ? 'bad' : ['approved', 'completed'].includes(String(ev.status).toLowerCase()) ? 'ok' : ''
                        return (
                          <li key={ev.id} className={tone}>
                            <span className="pa-tl-time">{fmtTime(ev.createdAt)}</span>
                            <span className="pa-tl-text">{t.text}</span>
                            <span className="pa-tl-src">{t.source}</span>
                          </li>
                        )
                      })}
                    </ol>
                    {a.lastError && <pre className="pa-error">{a.lastError}</pre>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <UserDetailModal open={Boolean(selectedUserId)} onClose={() => setSelectedUserId(null)} userId={selectedUserId} />
    </section>
  )
}

export default PaymentAttempts
