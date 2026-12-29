'use client'

import { Fragment, useState } from 'react'
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import Help from '@/components/dashboard/DashboardHelp'
import './Audience.scss'

const reelNotes = {
  engaged: {
    es: 'Sesiones con visita etiquetada y al menos una acción en ese reel durante el período. Cuenta pulsar Descargar, abrir la oferta Premium, elegir un plan o iniciar el pago. Una sesión suma una vez por reel. La misma persona puede tener varias sesiones.',
    en: 'Tagged sessions with at least one action for the same reel in these dates. Actions include pressing Download, opening the Premium offer, selecting a plan or starting checkout. Each session counts once per reel. A person can have several sessions.',
  },
  clicks: {
    es: 'Solicitudes al enlace corto del reel. Se filtran robots conocidos, pero pueden quedar revisiones automáticas. Se excluye la bio variable de Instagram.',
    en: 'Requests for a reel’s short link can come from people or automated checks. Rotating Instagram bio links are excluded.',
  },
  visits: {
    es: 'La tienda registra la etiqueta del reel al cargar la página. Puedes volver a la página o compartir la dirección final sin pasar de nuevo por el enlace corto. Por eso puede haber más visitas que accesos.',
    en: 'The store records the reel tag when a page loads. Revisiting or sharing the destination URL can generate more tagged visits without using the short link again.',
  },
  registrations: {
    es: 'Cuentas creadas en estas fechas con el número del reel o su campaña guardados al registrarse.',
    en: 'Accounts created during these dates with a reel number or campaign saved at signup.',
  },
  blocks: {
    es: 'Intentos de descargar contenido Premium sin plan activo. Pueden repetirse. Se cuentan por reel y el guion indica que falta el desglose por red.',
    en: 'Attempts to download Premium content without an active plan. Repeat attempts count. A dash means the network breakdown is unavailable.',
  },
  payments: {
    es: 'Pagos completados vinculados a un reel concreto. Saber que alguien llegó desde YouTube, por ejemplo, no basta para asignar la venta a un vídeo.',
    en: 'Completed payments linked to a specific reel. A YouTube referral alone, for example, cannot identify which video led to a sale.',
  },
  cop: {
    es: 'Suma de las ventas atribuidas a reels, en pesos colombianos, antes de descontar comisiones y gastos.',
    en: 'Total sales attributed to reels, in Colombian pesos, before fees and expenses.',
  },
}

const buyerNotes = {
  buyers: {
    es: 'Cuentas con al menos un pago completado en el período. Dos pagos de la misma cuenta cuentan como un comprador.',
    en: 'Accounts with at least one completed payment in the period. Two payments from the same account count as one buyer.',
  },
  repeat: {
    es: 'Compradores del período que ya habían pagado antes o que pagaron al menos dos veces dentro de estas fechas.',
    en: 'Buyers who paid before this period and again during it, or who paid at least twice within these dates.',
  },
  payments: {
    es: 'Cada pago completado en el período cuenta una vez. Se incluyen las recompras y se excluyen los intentos cancelados o fallidos.',
    en: 'Each completed payment in the period counts once. Repeat purchases are included. Cancelled or failed attempts are excluded.',
  },
  cop: {
    es: 'Total de los pagos completados en estas fechas, en pesos colombianos, antes de descontar comisiones y gastos.',
    en: 'Total completed payments during these dates, in Colombian pesos, before fees and expenses.',
  },
}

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
    timestamp: date => new Date(date).toLocaleString(locale, { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }),
    day: date => dateFmt.format(new Date(date)), moment: date => timeFmt.format(new Date(date)),
    channel: key => key === 'other' ? t('Otra fuente', 'Other source') : key === 'direct' ? t('Directo', 'Direct') : key,
  }
}

function Metrics({ items }) {
  return <div className="ci-kpis">
    {items.map(([label, value, note]) => (
      <div className="ci-kpi" key={label}><span>{label} <Help label={label} {...note} /></span><strong>{value}</strong></div>
    ))}
  </div>
}

function Empty({ children }) {
  return <div className="ci-empty">{children}</div>
}

function Reels({ data, fmt, range }) {
  const { t, num, money, day, channel } = fmt
  const { totals, items, trackingSince } = data
  const measured = trackingSince && new Date(trackingSince) < new Date(range.end)
  const partial = measured && new Date(trackingSince) > new Date(range.start)
  const sourceNames = { none: t('Sin dato', 'Unknown'), internal: t('La tienda', 'Store'), other: t('Otro sitio', 'Other site') }
  const referrers = counts => Object.entries(counts || {}).sort((a, b) => b[1] - a[1])
    .map(([name, n]) => (sourceNames[name] || name) + ' ' + num(n)).join(' · ')
  const cell = (row, key) => key === 'cop' ? money(row.cop)
    : key === 'engaged' && !measured ? '—' : num(row[key])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState(totals.payments ? 'payments' : totals.engaged ? 'engaged' : totals.registrations ? 'registrations' : 'visits')
  const [expanded, setExpanded] = useState(null)
  const [limit, setLimit] = useState(20)
  const columns = [
    ['engaged', t('Con acción', 'With action')],
    ['registrations', t('Registros', 'Signups')], ['blocks', t('Bloqueos', 'Blocks')],
    ['payments', t('Ventas', 'Sales')], ['cop', t('Ingresos', 'Revenue')],
    ['clicks', t('Accesos al enlace', 'Link requests')], ['visits', t('Visitas etiquetadas', 'Tagged visits')],
  ]
  const filtered = items.filter(row => ('#' + row.id + ' ' + (row.title || '')).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => b[sort] - a[sort] || b.visits - a.visits || b.clicks - a.clicks)
  const peak = Math.max(1, ...filtered.map(row => row[sort]))
  const networks = new Map()
  for (const row of items) {
    for (const c of row.channels) {
      const entry = networks.get(c.network) || { visits: 0, clicks: 0, payments: 0, engaged: 0, referrers: {} }
      for (const key of ['visits', 'clicks', 'payments', 'engaged']) entry[key] += c[key]
      for (const [name, value] of Object.entries(c.referrers || {})) {
        entry.referrers[name] = (entry.referrers[name] || 0) + value
      }
      networks.set(c.network, entry)
    }
  }
  const ranked = [...networks].sort((a, b) => b[1].visits - a[1].visits || b[1].clicks - a[1].clicks)
  return <div className="ci-stack ci-audience">
    <Metrics items={[
      [t('Sesiones con acción', 'Sessions with action'), cell(totals, 'engaged'), reelNotes.engaged],
      [t('Registros', 'Signups'), num(totals.registrations), reelNotes.registrations],
      [t('Bloqueos Premium', 'Premium blocks'), num(totals.blocks), reelNotes.blocks],
      [t('Ventas atribuidas', 'Attributed sales'), num(totals.payments), reelNotes.payments],
      [t('Ingreso bruto', 'Gross revenue'), money(totals.cop), reelNotes.cop],
    ]} />
    {(!measured || partial) && <p className="ci-note">
      {trackingSince ? t('Primer evento registrado el ', 'First recorded event on ') + fmt.timestamp(trackingSince) + ' · Bogotá. ' : ''}
      {partial ? t('El conteo cubre solo parte del período.', 'Counts cover part of this period.') : t('Sin medición de acciones para estas fechas.', 'Session actions were not tracked for these dates.')}
    </p>}
    <section className="ci-panel">
      <div className="ci-head">
        <h2>{t('Visitas por etiqueta de red', 'Visits by network tag')} <Help label={t('Visitas por etiqueta de red', 'Visits by network tag')}
          es="La etiqueta indica para qué red se creó el enlace. Se conserva al copiarlo o compartirlo en otro sitio. Las barras comparan visitas registradas con cada etiqueta."
          en="The tag identifies the intended network and stays with a shared link. Bars compare visits recorded for each tag." /></h2>
        <div className="ca-totals">
          <span>{t('Accesos al enlace corto', 'Short link requests')} <b>{num(totals.clicks)}</b> <Help label={t('Accesos al enlace corto', 'Short link requests')} {...reelNotes.clicks} /></span>
          <span>{t('Visitas etiquetadas', 'Tagged visits')} <b>{num(totals.visits)}</b> <Help label={t('Visitas etiquetadas', 'Tagged visits')} {...reelNotes.visits} /></span>
        </div>
      </div>
      <p className="ca-caution">{t(
        'La etiqueta indica para qué red se creó el enlace. Los accesos y las visitas pueden incluir revisiones automáticas o repetidas. No equivalen a personas.',
        'Tags identify the intended network. Requests and visits can include automated checks or repeated activity. These counts do not measure people.'
      )}</p>
      {ranked.length > 0 && <div className="ca-networks">
        {ranked.map(([name, counts]) => (
          <div key={name} className="ca-network">
            <span>{channel(name)}</span>
            <div className="ca-rail" aria-hidden><i style={{ width: counts.visits / Math.max(1, ranked[0][1].visits) * 100 + '%' }} /></div>
            <strong>{num(counts.visits)}</strong>
            <small>{num(counts.payments)} {t('ventas', 'sales')}</small>
          </div>
        ))}
      </div>}
      {ranked.length > 0 && <details className="ca-origins">
        <summary>{t('Comparar etiquetas y páginas anteriores', 'Compare tags with referring sites')}</summary>
        <p className="ci-muted">{t(
          'El navegador puede omitir el origen o mostrar una redirección. Si ambas redes coinciden, todavía puede tratarse de una revisión automática.',
          'Browsers may omit the previous page or report a redirect. Matching networks may still reflect an automated check.'
        )}</p>
        <div className="ci-table-wrap"><table className="ci-table">
          <thead><tr>
            <th scope="col">{t('Etiqueta', 'Tag')}</th>
            <th scope="col">{t('Visitas', 'Visits')}</th>
            <th scope="col">{t('Página anterior informada', 'Reported previous site')}</th>
            <th scope="col">{t('Sesiones con acción', 'Sessions with action')} <Help label={t('Sesiones con acción', 'Sessions with action')} {...reelNotes.engaged} /></th>
            <th scope="col">{t('Ventas', 'Sales')}</th>
          </tr></thead>
          <tbody>{ranked.map(([name, counts]) => <tr key={name}>
            <th scope="row">{channel(name)}</th>
            <td>{num(counts.visits)}</td>
            <td>{referrers(counts.referrers) || '—'}</td>
            <td>{cell(counts, 'engaged')}</td>
            <td>{num(counts.payments)}</td>
          </tr>)}</tbody>
        </table></div>
      </details>}
    </section>
    <section className="ci-panel ci-stack">
      <div className="ci-head">
        <h2>{t('Rendimiento por reel', 'Performance by reel')} <Help label={t('Rendimiento por reel', 'Performance by reel')}
          es="Incluye los reels publicados en el período y los anteriores que tuvieron actividad. Pulsa un título para ver sus redes o una columna para ordenar los resultados."
          en="Includes reels published in the period and earlier reels with activity. Select a title to see its networks or a column to sort the results." /> <span className="ci-pill">{num(items.length)}</span></h2>
        <div className="ca-tools">
          <input className="ci-input" type="search" aria-label={t('Buscar reel', 'Find reel')}
            placeholder={t('Título o número', 'Title or number')} value={search}
            onChange={e => { setSearch(e.target.value); setLimit(20) }} />
          <select className="ci-input" value={sort} aria-label={t('Ordenar por', 'Sort by')} onChange={e => setSort(e.target.value)}>
            {columns.map(([key, label]) => <option key={key} value={key}>{t('Ordenar por', 'Sort by')} · {label}</option>)}
          </select>
        </div>
      </div>
      <p className="ci-note">{t(
        'Abre un reel para comparar la etiqueta con la página anterior que informó el navegador. En YouTube Shorts, la URL de la descripción y los comentarios aparece como texto sin enlace.',
        'Expand a reel to compare link tags with previous pages reported by browsers. YouTube Shorts URLs in descriptions and comments are plain text.'
      )}</p>
      {!filtered.length ? <Empty>{search ? t('Ningún título coincide.', 'No titles match.')
        : t('No hay reels con publicaciones o actividad en estas fechas.', 'No reels published or active in these dates.')}</Empty>
        : <div className="ci-table-wrap">
          <table className="ci-table ca-table">
            <thead><tr>
              <th scope="col">Reel</th>
              {columns.map(([key, label]) => <th scope="col" key={key} aria-sort={key === sort ? 'descending' : undefined}>
                <button type="button" className="ca-sort" onClick={() => setSort(key)}>{label}{key === sort ? ' ↓' : ''}</button>
                {' '}<Help label={label} {...reelNotes[key]} />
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
                    {cell(row, key)}
                    {sort === key && <div className="ca-rail" aria-hidden><i style={{ width: row[key] / peak * 100 + '%' }} /></div>}
                  </td>)}
                </tr>
                {expanded === row.id && (!row.channels.length
                  ? <tr><td colSpan={columns.length + 1}>{t('Sin actividad con red identificada.', 'No activity with a known network.')}</td></tr>
                  : row.channels.map(c => <tr key={c.network} className="ca-subrow">
                    <td>{channel(c.network)}
                      {c.visits > 0 && <small className="ca-referrers">
                        {t('Página anterior', 'Previous page')} <Help label={t('Página anterior', 'Previous page')}
                          es="El navegador puede informar qué página abrió el destino, omitirla o indicar una redirección. Una coincidencia con la etiqueta tampoco confirma que haya una persona detrás."
                          en="The browser can report the previous site, omit it or report a redirect. A matching tag and referrer still cannot establish that a person visited." />
                        {' · '}{referrers(c.referrers)}
                      </small>}
                    </td>
                    {columns.map(([key]) => key === 'blocks'
                      ? <td key={key} title={t('El bloqueo se atribuye al reel completo.', 'Blocks are linked to the whole reel.')}>—</td>
                      : <td key={key}>{cell(c, key)}</td>)}
                  </tr>))}
              </Fragment>
            ))}</tbody>
          </table>
        </div>}
      {limit < filtered.length && <button type="button" className="ci-btn" onClick={() => setLimit(n => n + 20)}>{t('Mostrar más', 'Show more')}</button>}
      <div className="ca-notes">
        <p>{t('Los accesos al enlace corto y las visitas etiquetadas se cuentan por separado. Una persona puede generar varias visitas. Solo se atribuyen ventas con un reel identificado en el pago o su intento.', 'Short link requests and tagged visits are counted separately. A person can generate multiple visits. A sale needs a reel identified on its payment or attempt.')}</p>
        <p>{t('Ventas sin reel identificado en el período', 'Sales without an identified reel this period')} · {num(totals.otherSales)}</p>
        {totals.rotatingClicks > 0 && <p>{t('Accesos excluidos de la bio de Instagram por cambio de destino', 'Instagram bio requests excluded due to changing destinations')} · {num(totals.rotatingClicks)}</p>}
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
      <h3>{t('Recorrido de la última compra', 'Most recent purchase journey')} <Help label={t('Recorrido de la última compra', 'Most recent purchase journey')}
        es="La línea muestra el registro, la última interacción de cada tipo en las 24 horas previas al pago, el pago y la primera solicitud posterior disponible. Las horas son de Bogotá."
        en="The timeline shows signup, the last action of each type in the 24 hours before payment, payment and the first available request afterwards. Times are in Bogotá time." /></h3>
      <ol>{steps.map(step => (
        <li key={step.label} className={step.sale ? 'ca-sale' : ''}>
          <time dateTime={step.date} title={day(step.date)}>{moment(step.date)}</time>
          <div><strong>{step.label}</strong>{step.model && <small>{step.model}</small>}</div>
        </li>
      ))}</ol>
    </div>
    <div className="ca-facts">
      {row.origin && <p>{t('Primer modelo del recorrido', 'First model in journey')} <Help label={t('Primer modelo del recorrido', 'First model in journey')}
        es="Primer modelo seleccionado o abierto en el recorrido vinculado al pago. Ver una tarjeta mientras se desplaza por la página no cuenta."
        en="First model selected or opened in the journey linked to payment. Scrolling past a card does not count." /> · {row.origin}</p>}
      <p>{t('Intención registrada', 'Recorded intent')} <Help label={t('Intención registrada', 'Recorded intent')}
        es="Último modelo asociado a una barrera de acceso Premium o al clic en su oferta antes del pago. Puede ser distinto del primer modelo solicitado después."
        en="Last model linked to a Premium access barrier or offer click before payment. The first model requested afterwards may differ." /> · <strong>{row.intent || t('Sin dato', 'Unavailable')}</strong></p>
      <p>{num(row.requests)} {t('solicitudes de enlace en', 'link requests over')} {num(row.days)} {t('días de uso', 'active days')} <Help label={t('Días de uso', 'Active days')}
        es="Se cuenta cada fecha de Bogotá con solicitudes tras el último pago del período. Pedir tres enlaces el mismo día suma tres solicitudes y un día de uso."
        en="Each Bogotá date with requests after the last payment in the period counts once. Three links requested on the same date add three requests and one active day." /></p>
      {row.categories.length > 0 && <div className="ca-tools">
        {row.categories.map(([name, count]) => <span className="ci-pill" key={name}>{name} · {count}</span>)}
        <Help label={t('Categorías de modelos', 'Model categories')}
          es="Las cuatro categorías con más modelos distintos solicitados. Un modelo puede pertenecer a varias categorías."
          en="Up to four categories with the most distinct models requested. A model can belong to several categories." />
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
      [t('Compradores', 'Buyers'), num(totals.buyers), buyerNotes.buyers],
      [t('Con recompra', 'Repeat buyers'), num(totals.repeat), buyerNotes.repeat],
      [t('Pagos completados', 'Completed payments'), num(totals.payments), buyerNotes.payments],
      [t('Ingreso bruto', 'Gross revenue'), money(totals.cop), buyerNotes.cop],
    ]} />
    <section className="ci-panel ci-stack">
      <div className="ci-head">
        <h2>{t('Recorridos de compra', 'Purchase journeys')} <Help label={t('Recorridos de compra', 'Purchase journeys')}
          es="El filtro cambia las filas de la tabla. Los indicadores superiores siempre resumen todos los compradores del período."
          en="The filter changes the table rows. The figures above always cover all buyers in the period." /></h2>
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
              {[
                [t('Comprador', 'Buyer'), {
                  es: 'Número de fila y fecha de la última compra del período. La numeración cambia al elegir otras fechas.',
                  en: 'Row number and date of the last purchase in the period. Numbers may change when the date range changes.',
                }],
                [t('Canal', 'Channel'), {
                  es: 'Fuente asociada al último pago o su intento. Si falta y no hay un reel identificado, se usa la fuente del registro cuando está disponible.',
                  en: 'Source linked to the latest payment or attempt. When both the source and reel are unknown, the signup source is used if available.',
                }],
                [t('Primera solicitud', 'First request'), {
                  es: 'Primer enlace que se pidió tras el último pago del período. La entrega del enlace no confirma que se descargara el archivo.',
                  en: 'First link requested after the last payment in the period. Issuing a link does not confirm file transfer.',
                }],
                [t('Modelos', 'Models'), {
                  es: 'Modelos distintos solicitados desde el último pago hasta el final del período. Pedir el mismo tres veces cuenta como uno.',
                  en: 'Distinct models requested after the last payment through the end of the period. Three requests for the same model count as one.',
                }],
                [t('Compras', 'Purchases'), buyerNotes.payments],
                [t('Ingreso', 'Revenue'), buyerNotes.cop],
              ].map(([label, note]) => <th scope="col" key={label}>{label} <Help label={label} {...note} /></th>)}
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

export default function Audience({ data, tab, en, range }) {
  const fmt = formats(en)
  return tab === 'reels' ? <Reels data={data} fmt={fmt} range={range} /> : <Buyers data={data} fmt={fmt} />
}
