'use client'

import { Fragment, useState } from 'react'
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import './Audience.scss'

function formats(en) {
  const locale = en ? 'en-US' : 'es-CO'
  const t = (es, english) => en ? english : es
  const numeric = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
  const dateFmt = new Intl.DateTimeFormat(locale, {
    timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric',
  })
  const timeFmt = new Intl.DateTimeFormat(locale, {
    timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  })
  return {
    t, num: n => numeric.format(n), money: n => numeric.format(n) + ' COP',
    day: date => dateFmt.format(new Date(date)), moment: date => timeFmt.format(new Date(date)),
    channel: key => key === 'other' ? t('Otra fuente', 'Other source') : key === 'direct' ? t('Directo', 'Direct') : key,
  }
}

function Metrics({ items }) {
  return <div className="ci-kpis">
    {items.map(([label, value]) => (
      <div className="ci-kpi" key={label}><span>{label}</span><strong>{value}</strong></div>
    ))}
  </div>
}

function Empty({ children }) {
  return <div className="ci-empty">{children}</div>
}

function Reels({ data, fmt }) {
  const { t, num, money, day, channel } = fmt
  const { totals, items } = data
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('visits')
  const [expanded, setExpanded] = useState(null)
  const [limit, setLimit] = useState(20)
  const columns = [
    ['clicks', t('Clics', 'Clicks')], ['visits', t('Visitas', 'Visits')],
    ['registrations', t('Registros', 'Signups')], ['blocks', t('Bloqueos', 'Blocks')],
    ['payments', t('Ventas', 'Sales')], ['cop', t('Ingresos', 'Revenue')],
  ]
  const filtered = items.filter(row => ('#' + row.id + ' ' + (row.title || '')).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => b[sort] - a[sort] || b.visits - a.visits || b.clicks - a.clicks)
  const peak = Math.max(1, ...filtered.map(row => row[sort]))
  const networks = new Map()
  for (const row of items) {
    for (const c of row.channels) {
      const entry = networks.get(c.network) || { visits: 0, clicks: 0, payments: 0 }
      for (const key of ['visits', 'clicks', 'payments']) entry[key] += c[key]
      networks.set(c.network, entry)
    }
  }
  const ranked = [...networks].sort((a, b) => b[1].visits - a[1].visits || b[1].clicks - a[1].clicks)
  return <div className="ci-stack ci-audience">
    <Metrics items={[
      [t('Clics por enlace de reel', 'Reel link clicks'), num(totals.clicks)],
      [t('Visitas etiquetadas', 'Tagged visits'), num(totals.visits)],
      [t('Registros', 'Signups'), num(totals.registrations)],
      [t('Ventas atribuidas', 'Attributed sales'), num(totals.payments)],
      [t('Ingreso bruto', 'Gross revenue'), money(totals.cop)],
    ]} />
    {ranked.length > 0 && <section className="ci-panel">
      <div className="ci-head">
        <h2>{t('Visitas por red', 'Visits by network')}</h2>
        <span className="ci-muted">{t('Enlaces de reels', 'Reel links')}</span>
      </div>
      <div className="ca-networks">
        {ranked.map(([name, counts]) => (
          <div key={name} className="ca-network">
            <span>{channel(name)}</span>
            <div className="ca-rail" aria-hidden><i style={{ width: counts.visits / Math.max(1, ranked[0][1].visits) * 100 + '%' }} /></div>
            <strong>{num(counts.visits)}</strong>
            <small>{num(counts.payments)} {t('ventas', 'sales')}</small>
          </div>
        ))}
      </div>
    </section>}
    <section className="ci-panel ci-stack">
      <div className="ci-head">
        <h2>{t('Rendimiento por reel', 'Performance by reel')} <span className="ci-pill">{num(items.length)}</span></h2>
        <div className="ca-tools">
          <input className="ci-input" type="search" aria-label={t('Buscar reel', 'Find reel')}
            placeholder={t('Título o número', 'Title or number')} value={search}
            onChange={e => { setSearch(e.target.value); setLimit(20) }} />
          <select className="ci-input" value={sort} aria-label={t('Ordenar por', 'Sort by')} onChange={e => setSort(e.target.value)}>
            {columns.map(([key, label]) => <option key={key} value={key}>{t('Ordenar por', 'Sort by')} · {label}</option>)}
          </select>
        </div>
      </div>
      {!filtered.length ? <Empty>{search ? t('Ningún título coincide.', 'No titles match.')
        : t('No hay reels con publicaciones o actividad en estas fechas.', 'No reels published or active in these dates.')}</Empty>
        : <div className="ci-table-wrap">
          <table className="ci-table ca-table">
            <thead><tr>
              <th scope="col">Reel</th>
              {columns.map(([key, label]) => <th scope="col" key={key} aria-sort={key === sort ? 'descending' : undefined}>
                <button type="button" className="ca-sort" onClick={() => setSort(key)}>{label}{key === sort ? ' ↓' : ''}</button>
              </th>)}
            </tr></thead>
            <tbody>{filtered.slice(0, limit).map(row => (
              <Fragment key={row.id}>
                <tr className={expanded === row.id ? 'ca-open' : ''}>
                  <td>
                    <button className="ca-toggle" type="button" aria-expanded={expanded === row.id}
                      onClick={() => setExpanded(expanded === row.id ? null : row.id)}>
                      <ExpandMoreRounded fontSize="small" />
                      <span>{row.title || 'Reel #' + row.id}
                        <small>#{row.id}{row.publishedAt && ' · ' + day(row.publishedAt)}</small>
                      </span>
                    </button>
                  </td>
                  {columns.map(([key]) => <td key={key}>
                    {key === 'cop' ? money(row.cop) : num(row[key])}
                    {sort === key && <div className="ca-rail" aria-hidden><i style={{ width: row[key] / peak * 100 + '%' }} /></div>}
                  </td>)}
                </tr>
                {expanded === row.id && (!row.channels.length
                  ? <tr><td colSpan={7}>{t('Sin actividad con red identificada.', 'No activity with a known network.')}</td></tr>
                  : row.channels.map(c => <tr key={c.network} className="ca-subrow">
                    <td>{channel(c.network)}</td>
                    <td>{num(c.clicks)}</td><td>{num(c.visits)}</td><td>{num(c.registrations)}</td>
                    <td title={t('El bloqueo se atribuye al reel completo.', 'Blocks are linked to the whole reel.')}>—</td>
                    <td>{num(c.payments)}</td><td>{money(c.cop)}</td>
                  </tr>))}
              </Fragment>
            ))}</tbody>
          </table>
        </div>}
      {limit < filtered.length && <button type="button" className="ci-btn" onClick={() => setLimit(n => n + 20)}>{t('Mostrar más', 'Show more')}</button>}
      <div className="ca-notes">
        <p>{t('Los clics cuentan accesos al enlace corto. Una visita requiere que la tienda registre la campaña. Solo se atribuyen ventas con un reel identificado en el pago o su intento.', 'Clicks count short link opens. A visit requires a campaign recorded by the store. A sale needs a reel identified on its payment or attempt.')}</p>
        <p>{t('Ventas sin reel identificado en el período', 'Sales without an identified reel this period')} · {num(totals.otherSales)}</p>
        {totals.rotatingClicks > 0 && <p>{t('Clics excluidos de la bio de Instagram por cambio de destino', 'Instagram bio clicks excluded due to changing destinations')} · {num(totals.rotatingClicks)}</p>}
      </div>
    </section>
  </div>
}

function Journey({ row, fmt }) {
  const { t, moment, money, num, day } = fmt
  const names = {
    search_click: t('Última selección en búsqueda', 'Last search selection'),
    model_view: t('Último modelo visto', 'Last model viewed'),
    premium_blocked: t('Bloqueo Premium', 'Premium block'),
    plan_selected: t('Selección de plan', 'Plan selection'),
    checkout_started: t('Inicio del pago', 'Checkout started'),
  }
  const steps = [
    { label: t('Registro', 'Signup'), date: row.registeredAt },
    ...row.timeline.map(e => ({ label: names[e.name], model: e.model, date: e.date })),
    { label: t('Compra', 'Purchase') + ' · ' + row.purchases[0].plan, date: row.paidAt, sale: true },
    row.firstRequest && { label: t('Primer enlace solicitado', 'First link requested'), date: row.firstRequest.date, model: row.firstRequest.title },
  ].filter(s => s?.date).sort((a, b) => new Date(a.date) - new Date(b.date))
  return <div className="ca-journey">
    <div>
      <h3>{t('Recorrido de la última compra', 'Most recent purchase journey')}</h3>
      <ol>{steps.map(step => (
        <li key={step.label} className={step.sale ? 'ca-sale' : ''}>
          <time dateTime={step.date} title={day(step.date)}>{moment(step.date)}</time>
          <div><strong>{step.label}</strong>{step.model && <small>{step.model}</small>}</div>
        </li>
      ))}</ol>
    </div>
    <div className="ca-facts">
      {row.origin && <p>{t('Primer modelo del recorrido', 'First model in journey')} · {row.origin}</p>}
      <p>{t('Intención registrada', 'Recorded intent')} · <strong>{row.intent || t('Sin dato', 'Unavailable')}</strong></p>
      <p>{num(row.requests)} {t('solicitudes de enlace en', 'link requests over')} {num(row.days)} {t('días de uso', 'active days')}</p>
      {row.categories.length > 0 && <div className="ca-tools">
        {row.categories.map(([name, count]) => <span className="ci-pill" key={name}>{name} · {count}</span>)}
      </div>}
      {row.models.length > 0 && <details>
        <summary>{t('Primeros modelos solicitados', 'First models requested')} ({row.models.length})</summary>
        <ul>{row.models.map((name, index) => <li key={index}>{name}</li>)}</ul>
      </details>}
      <details>
        <summary>{t('Compras del período', 'Purchases in period')} ({row.purchases.length})</summary>
        <ul>{row.purchases.map((p, index) => <li key={index}>{day(p.date)} · {p.plan} · {money(p.cop)}</li>)}</ul>
      </details>
      {row.prior > 0 && <p>{t('Compras anteriores al período', 'Purchases before period')} · {row.prior} · {t('Primera', 'First')} {day(row.firstPaidAt)}</p>}
    </div>
  </div>
}

function Buyers({ data, fmt }) {
  const { t, money, channel, day, num } = fmt
  const { totals, items, limited } = data
  const [expanded, setExpanded] = useState(null)
  const [filter, setFilter] = useState('all')
  const returning = row => row.prior > 0 || row.purchases.length > 1
  const visible = items.filter(row => filter === 'all' || (filter === 'repeat') === returning(row))
  return <div className="ci-stack ci-audience">
    <Metrics items={[
      [t('Compradores', 'Buyers'), num(totals.buyers)],
      [t('Con recompra', 'Repeat buyers'), num(totals.repeat)],
      [t('Pagos completados', 'Completed payments'), num(totals.payments)],
      [t('Ingreso bruto', 'Gross revenue'), money(totals.cop)],
    ]} />
    <section className="ci-panel ci-stack">
      <div className="ci-head">
        <h2>{t('Recorridos de compra', 'Purchase journeys')}</h2>
        <select className="ci-input" value={filter} aria-label={t('Tipo de comprador', 'Buyer type')} onChange={e => setFilter(e.target.value)}>
          <option value="all">{t('Todos los compradores', 'All buyers')}</option>
          <option value="first">{t('Una sola compra', 'Single purchase')}</option>
          <option value="repeat">{t('Con recompra', 'Repeat buyers')}</option>
        </select>
      </div>
      <p className="ci-muted">{t('Despliega un comprador para ver el último evento de cada tipo en las 24 horas previas al pago y las solicitudes posteriores hasta el fin del período.', 'Expand a buyer for the last interaction of each type in the 24 hours before payment and requests until the period ends.')}</p>
      {totals.buyers > items.length && <p>{t('Detalle limitado a los compradores más recientes', 'Details limited to most recent buyers')} · {items.length}</p>}
      {limited && <p>{t('El volumen de actividad supera el límite de detalle. Acorta el período para ver más interacciones.', 'Activity exceeds the detail limit. Shorten the period for more interactions.')}</p>}
      {!visible.length ? <Empty>{t('No hay compradores para esta selección.', 'No buyers in this selection.')}</Empty>
        : <div className="ci-table-wrap">
          <table className="ci-table ca-table ca-buyers">
            <thead><tr>
              {[t('Comprador', 'Buyer'), t('Canal', 'Channel'), t('Primera solicitud', 'First request'),
                t('Modelos', 'Models'), t('Compras', 'Purchases'), t('Ingreso', 'Revenue')].map(label => <th scope="col" key={label}>{label}</th>)}
            </tr></thead>
            <tbody>{visible.map(row => (
              <Fragment key={row.number}>
                <tr className={expanded === row.number ? 'ca-open' : ''}>
                  <td><button type="button" className="ca-toggle" aria-expanded={expanded === row.number}
                    onClick={() => setExpanded(expanded === row.number ? null : row.number)}>
                    <ExpandMoreRounded fontSize="small" />
                    <span>#{String(row.number).padStart(2, '0')} · {day(row.paidAt)}
                      <small>{returning(row) ? t('Recompra', 'Repeat') : t('Primera compra', 'First purchase')}</small>
                    </span>
                  </button></td>
                  <td>{channel(row.source)}{row.reelId && <small>Reel #{row.reelId}</small>}</td>
                  <td>{row.firstRequest?.title || '—'}</td>
                  <td>{num(row.distinctModels)}</td>
                  <td>{num(row.purchases.length)}</td>
                  <td>{money(row.cop)}</td>
                </tr>
                {expanded === row.number && <tr><td colSpan={6}><Journey row={row} fmt={fmt} /></td></tr>}
              </Fragment>
            ))}</tbody>
          </table>
        </div>}
      <p className="ci-muted">{t('Cada número identifica una fila de esta selección. La primera solicitud es una pista de interés. No demuestra qué motivó el pago ni confirma que se descargara el archivo.', 'Numbers identify rows in this selection. A first request indicates possible interest. It does not establish the purchase motive or confirm file transfer.')}</p>
    </section>
  </div>
}

export default function Audience({ data, tab, en }) {
  const fmt = formats(en)
  return tab === 'reels' ? <Reels data={data} fmt={fmt} /> : <Buyers data={data} fmt={fmt} />
}
