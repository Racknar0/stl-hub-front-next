'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import NorthEast from '@mui/icons-material/NorthEastRounded'
import Info from '@mui/icons-material/InfoOutlined'
import Help from '@/components/dashboard/DashboardHelp'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

function formats(en) {
  const locale = en ? 'en-US' : 'es-CO'
  const num = (n, digits = 0) => n == null ? '—' : n.toLocaleString(locale, { maximumFractionDigits: digits })
  const usd = n => n == null ? '—' : 'US$' + num(n, 2)
  const cop = n => n == null ? '—' : '$' + num(n)
  const pct = n => n == null ? '—' : num(n, 2) + ' %'
  const when = (iso, unit) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale, {
    month:'short', ...(unit === 'month' ? {year:'numeric'} : { day:'numeric' }), timeZone:'UTC',
  })
  const t = (es, english) => en ? english : es
  return { num, usd, cop, pct, when, t }
}

function Coverage({ coverage, en }) {
  const {t,num} = formats(en)
  const day = coverage.firstEvent && new Date(coverage.firstEvent).toLocaleDateString(en ? 'en-US':'es-CO', { timeZone: 'America/Bogota' })
  return <div className="ci-note"><Info fontSize="small" />
    {day ? t('En este período hay eventos desde el ' + day + '. ', 'Events in this period start on ' + day + '. ') +
      t(num(coverage.journeys) + ' recorridos y ' + coverage.intentSales + ' ventas con modelo identificado.', num(coverage.journeys) + ' journeys and ' + coverage.intentSales + ' sales with a recorded model.')
      : t('No hay eventos de navegación para el período. Los pagos históricos se muestran por separado.', 'No browsing events for this period. Historical payments are shown separately.')}
  </div>
}

function Kpi({ label, value, change, note, es, en }) {
  return <div className="ci-kpi"><span>{label} <Help label={label} es={es} en={en} /></span><strong>{value}</strong>
    <small className={change > 0 ? 'ci-plus' : change < 0 ? 'ci-minus' : 'ci-muted'}>{note}</small></div>
}

export function PayPalRecovery({ data, en }) {
  const { t, num, usd, cop } = formats(en)
  return <section className="ci-stack">
    <div className="ci-panel ci-stack">
      <h2>{t('Ventas recuperadas tras salir de PayPal', 'Sales recovered after leaving PayPal')}</h2>
      <p className="ci-muted">{t(
        'Se usa la fecha del cobro. Contamos los pagos completados desde la pantalla de recuperación del mismo plan. El nuevo intento debe iniciarse dentro de las 24 horas siguientes al primero.',
        'Filtered by payment date. Counts completed payments from the recovery screen for the same plan. The new attempt must start within 24 hours of the first one.')}</p>
      <div className="ci-kpis">
        <Kpi label={t('Ventas recuperadas', 'Recovered sales')} value={num(data.recoveredSales)}
          note={t('Pagos confirmados', 'Confirmed payments')}
          es="Suma los reintentos en PayPal y los cambios a Mercado Pago con un cobro confirmado. Cada orden cuenta una vez."
          en="Successful PayPal retries and switches to Mercado Pago. Each order counts once." />
        <Kpi label={t('Ingreso bruto', 'Gross revenue')} value={usd(data.grossUsd)}
          note={cop(data.grossCop) + ' COP'}
          es="El mismo importe recuperado se muestra en dos monedas. La conversión es orientativa y no descuenta comisiones."
          en="The same recovered amount in two currencies. Currency conversion is indicative and fees are not deducted." />
        <Kpi label={t('Reintentaron con PayPal', 'Retried with PayPal')} value={num(data.retriedSales)}
          note={t('Ventas por reintento', 'Sales after retry')}
          es="Compras completadas con una nueva orden de PayPal vinculada al intento anterior."
          en="Completed purchases with a new PayPal order linked to the previous attempt." />
        <Kpi label={t('Cambiaron de método', 'Switched method')} value={num(data.switchedSales)}
          note="PayPal → Mercado Pago"
          es="Compras que empezaron en PayPal y terminaron con un pago confirmado por Mercado Pago."
          en="Purchases that started with PayPal and ended with a confirmed Mercado Pago payment." />
      </div>
    </div>
    <div className="ci-panel ci-note"><Info fontSize="small" />
      <p>{t('Órdenes confirmadas al consultar el estado', 'Orders confirmed by checking payment status')}
        {' · '}<strong>{num(data.verifiedOrders)}</strong>. {t(
          'Son cobros de la orden original que se verificaron más tarde. Se muestran aparte para evitar contarlos como nuevas ventas.',
          'These original orders were confirmed later. They are shown separately to avoid counting them as new sales.')}</p>
    </div>
  </section>
}

function Trend({ data, en, range, period }) {
  const { days } = range
  const {t, usd, num, when} = formats(en)
  const [unit, setUnit] = useState(days > 100 ? 'month' : days > 40 ? 'week' : 'day')
  const [metric, setMetric] = useState('grossUsd')
  const rows = data.series[unit]
  const label = {grossUsd:t('Ingresos brutos','Gross revenue'), registrations:t('Registros','Sign-ups'), sales:t('Ventas','Sales')}
  const money = metric === 'grossUsd'
  const render = money ? usd : num
  const chart = {
    labels: rows.map(p => when(p.date, unit)),
    datasets: [{ label:label[metric], data:rows.map(p => p[metric]), borderRadius:4,
      backgroundColor:money ? '#59ddc3' : '#66bbff', hoverBackgroundColor:'#cbfff5', maxBarThickness:46 }],
  }
  return <section className="ci-panel ci-trend">
    <div className="ci-head">
      <div className="ci-actions">
        <select className="ci-input" value={metric} onChange={e=>setMetric(e.target.value)} aria-label={t('Indicador','Metric')}>
          {Object.entries(label).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <Help label={label[metric]}
          es="Cada barra suma el indicador dentro de las fechas seleccionadas, en hora de Bogotá. Las semanas empiezan el lunes. La primera y la última barra pueden cubrir solo parte de una semana o un mes."
          en="Each bar adds up the selected metric within the date range, using Bogotá time. Weeks start on Monday. The first and last bars may cover only part of a week or month." />
      </div>
      <div className="ci-switch">{[['day','Día','Day'],['week','Semana','Week'],['month','Mes','Month']].map(([k,es,english]) =>
        <button key={k} aria-pressed={unit===k} onClick={()=>setUnit(k)}>{t(es,english)}</button>)}</div>
    </div>
    <div className="ci-canvas"><Bar data={chart} role="img" aria-label={label[metric]} options={{
      maintainAspectRatio:false, responsive:true, animation:false,
      interaction:{intersect:false,mode:'index'},
      plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>label[metric] + ' · ' + render(c.raw), afterLabel:c=>money ? t('Ventas','Sales') + ' · ' + rows[c.dataIndex].sales : ''}}},
      scales:{
        y:{beginAtZero:true, suggestedMax:1, ticks:{precision:0, maxTicksLimit:6,color:'#a6bace',callback:v=>render(v)}, grid:{color:'#233449'}},
        x:{ticks:{color:'#a6bace', maxTicksLimit:8, maxRotation:0},grid:{display:false}},
      },
    }}/></div>
    <small className="ci-muted">
      {period === 'all' ? t('Acumulado histórico.', 'All available history.')
        : days === 1 ? t('Comparación con el día anterior completo.', 'Compared with the full previous day.')
          : t('Comparación con los ', 'Compared with the previous ') + days + t(' días anteriores.', ' days.')}
      {new Date(range.end) > new Date(range.now) && t(' Hoy sigue en curso.', ' Today is incomplete.')}
    </small>
  </section>
}

export function Summary({data,en,href,range,period}) {
  const {current:c, previous:p, goal:g} = data
  const {t, usd, cop, num, pct, when} = formats(en)
  const progress = g.usd / g.target * 100
  const missing = Math.max(0, g.target - g.usd)
  const delta = (key, format=num) => {
    const diff = c[key] - p[key]
    return {change:period==='all' ? 0 : diff, note:period==='all' ? t('Acumulado','Lifetime') :
      c[key]==null || p[key]==null ? t('Sin base previa','No baseline') :
        (diff>0 ? '↑ ' : diff<0 ? '↓ ' : '= ') + format(Math.abs(diff)) + t(' vs. anterior',' vs. previous')}
  }
  return <div className="ci-stack">
    <div className="ci-kpis">
      <Kpi label={t('Facturación bruta','Gross revenue')} value={usd(c.grossUsd)} {...delta('grossUsd',usd)}
        es="Suma de pagos completados antes de comisiones y gastos. Los pagos en pesos se convierten a dólares con la tasa de referencia al pie del resumen."
        en="Completed payments before fees and expenses. Peso payments are converted to US dollars at the reference rate shown below." />
      <Kpi label={t('Ventas','Sales')} value={num(c.sales)} {...delta('sales')}
        es="Cada pago completado cuenta una vez. Un plan de tres meses cuenta como una venta y una renovación pagada suma otra."
        en="Each completed payment counts once. A three-month plan counts as one sale, and a paid renewal adds another." />
      <Kpi label={t('Compradores','Buyers')} value={num(c.buyers)} {...delta('buyers')}
        es="Cuentas distintas que pagaron durante el período. Si una cuenta compra dos veces, suma dos ventas y un comprador."
        en="Distinct accounts that paid during the period. Two purchases by the same account count as two sales and one buyer." />
      <Kpi label={t('Registros','Sign-ups')} value={num(c.registrations)} {...delta('registrations')}
        es="Cuentas creadas en las fechas seleccionadas, incluso si siguen pendientes de activación. Las flechas muestran la diferencia con el mismo número de días anteriores."
        en="Accounts created in the selected period, including those awaiting activation. Arrows show the change from the preceding period of equal length." />
      <Kpi label={t('Registro a compra','Sign-up to sale')} value={pct(c.conversion)} {...delta('conversion',v=>num(v,2)+' pp')}
        es="Porcentaje de cuentas nuevas que pagaron dentro del mismo período. Si compran 5 de 100, la conversión es 5 %. Subir del 5 % al 7 % equivale a 2 puntos porcentuales (pp)."
        en="Share of new accounts that paid in the same period. If 5 out of 100 buy, conversion is 5%. Going from 5% to 7% is a gain of 2 percentage points (pp)." />
    </div>
    <div className="ci-hero">
      <Trend data={data} en={en} range={range} period={period}/>
      <section className="ci-panel ci-goal">
        <div className="ci-head"><h2>{t('Meta mensual','Monthly goal')} <Help label={t('Meta mensual','Monthly goal')}
          es="Mide la facturación bruta del mes actual frente a US$100, con cualquier filtro de fechas. Incluye compras únicas y renovaciones. La estimación de ventas restantes supone US$7 por pago."
          en="Tracks this calendar month’s gross sales toward US$100, regardless of the date filter. Includes one-time purchases and renewals. Remaining sales assume US$7 per payment." /></h2><span className="ci-pill">{when(g.month + '-01','month')}</span></div>
        <div className="ci-dial">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="53" />
            <circle cx="60" cy="60" r="53" pathLength="100" strokeDasharray={Math.min(100,progress) + ' 100'} />
          </svg>
          <div><b>{pct(Math.round(progress))}</b><small>{usd(g.usd)} / {usd(g.target)}</small></div>
        </div>
        <p>{missing ? t('Faltan ','Remaining ') + usd(missing) : t('Meta alcanzada','Goal reached')}</p>
        <small className="ci-muted">{missing ? t('Equivale a ','Equivalent to ') + Math.ceil(missing/7) + t(' ventas de US$7',' sales at US$7') : t('Facturación del mes en curso','Gross sales this month')}</small>
      </section>
    </div>
    <div className="ci-grid">
      <section className="ci-panel ci-stack">
        <div className="ci-head"><h2>{t('Quién compra','Buyer mix')} <Help label={t('Quién compra','Buyer mix')}
          es="Un comprador es nuevo si hizo su primera compra en estas fechas, aunque vuelva a pagar en el mismo período. Los demás ya habían comprado antes de la fecha inicial."
          en="A buyer is new if their first purchase was during the selected period, even if they paid again in that period. Previous buyers had already paid before the start date." /></h2><Link className="ci-more" href={href('buyers')}>{t('Ver recorridos','Journeys')} <NorthEast /></Link></div>
        <div className="ci-mix"><span style={{width:(c.buyers ? 100*c.newBuyers/c.buyers : 0)+'%'}}/><span style={{width:(c.buyers ? 100*c.returningBuyers/c.buyers : 0)+'%'}}/></div>
        <div className="ci-head"><span>{t('Nuevos','New')} <b>{c.newBuyers}</b></span><span>{t('Con compra previa','Previous buyers')} <b>{c.returningBuyers}</b></span></div>
        <small className="ci-muted">{t('Valor medio por venta en COP','Average order in COP')} · {cop(c.averageCop)} <Help label={t('Valor medio por venta en COP','Average order in COP')}
          es="Divide los ingresos brutos en pesos colombianos entre el número de ventas. Una misma persona puede aportar varios pagos al promedio."
          en="Gross revenue in Colombian pesos divided by the number of sales. A single buyer can contribute several payments to the average." /></small>
      </section>
      <section className="ci-panel ci-stack">
        <div className="ci-head"><h2>{t('Seguimiento comercial','Tracking coverage')} <Help label={t('Seguimiento comercial','Tracking coverage')}
          es="Un recorrido reúne acciones en una pestaña. Una venta tiene modelo identificado si el pago se pudo vincular a un único modelo de interés. Las ventas sin recorrido también suman ingresos."
          en="A journey groups actions in one browser tab. A sale has a recorded model when its payment links to a single model of interest. Sales without a linked journey still count toward revenue." /></h2><Link className="ci-more" href={href('funnel')}>{t('Ver embudo','Funnel')} <NorthEast /></Link></div>
        <Coverage coverage={data.coverage} en={en}/>
        {c.sales > data.coverage.linkedSales && <Link className="ci-watch" href={href('buyers')}>
          {c.sales - data.coverage.linkedSales} {t('ventas sin recorrido vinculado. Revisar historial','sales without a linked journey. Review history')} ↗
        </Link>}
        <p>{c.converted} {t('de','of')} {c.registrations} {t('cuentas nuevas compraron en el período.','new accounts bought during this period.')}</p>
      </section>
    </div>
    <small className="ci-muted">{t('Importes brutos equivalentes. Referencia para pagos en pesos','Gross equivalents. Reference for peso payments')} · US$1 ≈ {cop(g.rate)} COP</small>
  </div>
}

// Una sola ayuda junto al detalle del paso seleccionado mantiene las barras pulsables.
const stageHelp = {
  model_view: {
    es: 'El visitante abrió una ficha o la vista rápida de un modelo. Ver la tarjeta en el catálogo por sí solo no cuenta.',
    en: 'The visitor opened a model page or its quick view. Seeing a card in the catalog alone does not count.',
  },
  download_click: {
    es: 'El visitante pulsó Descargar. Aún puede tener que iniciar sesión o contratar Premium para recibir el enlace.',
    en: 'The visitor clicked Download. They may still need to sign in or purchase Premium to receive the link.',
  },
  premium_blocked: {
    es: 'El visitante intentó descargar ese modelo y necesitaba una membresía activa. La petición de iniciar sesión se mide aparte.',
    en: 'The visitor tried to download that model and needed an active membership. Sign-in prompts are tracked separately.',
  },
  premium_offer_click: {
    es: 'Tras el bloqueo, el visitante pulsó la opción de suscribirse o renovar para ese modelo. Ver la oferta sin pulsarla cuenta solo en las interacciones.',
    en: 'After the restriction, the visitor clicked the option to subscribe or renew for that model. Viewing the offer alone appears in the interactions section.',
  },
  pricing_view: {
    es: 'Los planes aparecieron en pantalla. Una compra desde el chat puede saltarse este paso y seguir apareciendo en Rutas de compra.',
    en: 'The pricing options appeared on screen. A purchase from chat can skip this step and still appear under Purchase paths.',
  },
  plan_selected: {
    es: 'El visitante eligió un plan. Si se detiene aquí, revisa si pudo iniciar sesión y elegir cómo pagar.',
    en: 'The visitor chose a plan. If they stop here, check whether they could sign in and choose a payment method.',
  },
  checkout: {
    es: 'El servidor registró un intento de pago después de elegir el plan. Varios intentos en un mismo recorrido cuentan una sola vez en este paso.',
    en: 'The server recorded a payment attempt after plan selection. Multiple attempts in one journey count once at this step.',
  },
  purchase: {
    es: 'El intento aprobado coincide con un pago completado de la misma cuenta y recorrido. Las ventas sin todos los pasos siguen incluidas en la facturación.',
    en: 'An approved attempt matches a completed payment for the same account and journey. Sales missing earlier steps still count toward revenue.',
  },
}

function PurchasePaths({routes, sales, en}) {
  const {t, num} = formats(en)
  const title = t('Rutas de compra','Purchase paths')
  const labels = {
    chat:t('Desde el chat','From chat'), registration:t('Con registro','With sign-up'),
    login:t('Con inicio de sesión','With sign-in'), model:t('Desde una ficha','From a model'),
    direct:t('Desde planes','From plans'), unknown:t('Sin ruta identificada','Unidentified path'),
  }
  const columns = [
    ['journeys', t('Recorridos','Journeys'), 'Pestañas con una selección de plan o un intento de pago durante el período. Cada recorrido se cuenta una vez.', 'Journeys with a plan choice or payment attempt in the period. Each journey is counted once.'],
    ['checkouts', t('Con intento','With attempt'), 'Recorridos con al menos un intento registrado en el servidor. Los reintentos en el mismo recorrido cuentan una sola vez.', 'Journeys with one or more payment attempts on the server. Retries in a journey count once.'],
    ['sales', t('Compras','Purchases'), 'Pagos completados en estas fechas. Un recorrido puede generar varias compras. Las compras sin vínculo claro también se incluyen en el total.', 'Completed payments within these dates. A journey can generate multiple purchases. The total also includes payments without a clear link.'],
  ]
  return <section className="ci-panel ci-stack">
    <div className="ci-head">
      <h2>{title} <Help label={title}
        es="Si se observan varias señales, se elige una sola ruta en este orden de prioridad. Primero chat, luego registro, inicio de sesión, ficha y planes. Se consideran las acciones hasta el primer intento de pago o, si aún no lo hay, hasta la última selección de plan."
        en="Each journey is assigned to one path. Chat takes priority, followed by sign-up, sign-in, a model view and plans. Actions are considered up to the first payment attempt or, if none, the last plan selection." /></h2>
      <span className="ci-pill">{t('Compras totales','Total purchases')} · {num(sales)}</span>
    </div>
    <p className="ci-muted">{t('Aquí también entran las compras que se saltaron pasos del embudo. Cada compra aparece en una sola fila.',
      'Includes purchases that skipped funnel steps. Each purchase appears in one row.')}</p>
    <table className="ci-table ci-paths">
      <thead><tr><th scope="col">{t('Ruta','Path')}</th>
        {columns.map(([key,label,es,english]) => <th scope="col" key={key}>{label} <Help label={label} es={es} en={english} /></th>)}
      </tr></thead>
      <tbody>{routes.map(row => <tr key={row.key}>
        <th scope="row">{labels[row.key]} {row.key === 'unknown' && <Help label={labels.unknown}
          es="Puede faltar el recorrido, haber datos contradictorios o haberse iniciado el pago antes del período. Por eso puede haber compras sin un intento visible en estas fechas."
          en="A journey can be missing or ambiguous, or payment may have started earlier. A sale can therefore appear without an attempt during the selected dates." />}</th>
        {columns.map(([key]) => <td className={key === 'sales' && row.sales ? 'ci-plus' : ''} key={key}>{num(row[key])}</td>)}
      </tr>)}</tbody>
    </table>
  </section>
}

export function Funnel({data, en, href}) {
  const {t, num, pct} = formats(en)
  const [mode, setMode] = useState(data.flexibleStages ? 'flexibleStages' : 'stages')
  const views = [
    ['flexibleStages', t('Desde la ficha','From model'), t('Desde cualquier ficha hasta elegir un plan en el mismo recorrido. El desglose por modelo está en Modelos.', 'From any model to choosing a plan in the same journey. See Models for per-model attribution.')],
    ['directStages', t('Desde planes','From plans'), t('Incluye todos los orígenes que llegaron a precios.','Includes every source that reached pricing.')],
    ['stages', t('Con bloqueo Premium','With Premium restriction'), t('Los primeros cuatro pasos deben ocurrir en la misma ficha y en orden.','The first four steps must happen on the same model in order.')],
  ].filter(([key]) => data[key])
  const rows = data[mode] || data.stages
  const [step, selectStep] = useState(0)
  const selected = rows[step] || rows[0]
  const names = {
    model_view:t('Ficha abierta','Model opened'),download_click:t('Clic en descargar','Download click'),
    premium_blocked:t('Bloqueo Premium','Premium restriction'),premium_offer_click:t('Clic en la oferta','Offer click'),
    pricing_view:t('Precios visibles','Pricing viewed'),plan_selected:t('Plan elegido','Plan selected'),
    checkout:t('Intento de pago','Payment attempt'),purchase:t('Compra confirmada','Confirmed purchase'),
  }
  const signals = [
    ['loginRequired','Acceso requerido','Login required'], ['premiumBlocked','Bloqueos Premium','Premium restrictions'],
    ['offerViews','Ofertas vistas','Offers seen'], ['offerClicks','Ofertas pulsadas','Offers clicked'],
    ['registrationStarts','Registros iniciados','Sign-ups started'], ['registrations','Registros completados','Sign-ups completed'],
    ['logins','Sesiones iniciadas','Sign-ins'], ['opened','Enlaces abiertos','Links opened'],
    ['errors','Errores de descarga','Download errors'],
  ]
  const payments = [['approved','Aprobados','Approved'],['cancelled','Cancelados','Cancelled'],['failed','Fallidos','Failed'],['pending','Pendientes','Pending']]
  return <div className="ci-stack">
    <Coverage coverage={data.coverage} en={en} />
    <div className="ci-hero">
      <section className="ci-panel ci-stack">
        <div className="ci-head">
          <h2>{t('Embudo de compra','Purchase funnel')} <Help label={t('Embudo de compra','Purchase funnel')}
            es="Cada barra muestra cuántos recorridos siguieron los pasos en orden. El porcentaje indica cuántos avanzaron desde el paso anterior. Pulsa una fila para ver cuántos se quedaron atrás."
            en="Each bar shows how many journeys followed the steps in order. The percentage is the share that advanced from the previous step. Select a row to see how many stopped progressing." /></h2>
          <div className="ci-switch">{views.map(([key,label]) => <button key={key} type="button" aria-pressed={key===mode} onClick={()=>{setMode(key);selectStep(0)}}>
            {label}
          </button>)}</div>
        </div>
        <p className="ci-muted">{views.find(([key]) => key === mode)?.[2]}</p>
        {rows.map((row,i) => <button key={row.key} className="ci-stage" aria-pressed={step===i} onClick={()=>selectStep(i)}>
          <span>{names[row.key]}</span>
          <span className="ci-rail"><i style={{width:100*row.count/(rows[0].count||1)+'%'}}/></span>
          <b>{num(row.count)}</b><small>{pct(row.rate)}</small>
        </button>)}
        <div className="ci-note"><span>{names[selected.key]} <Help key={selected.key} label={names[selected.key]} {...stageHelp[selected.key]} /> · {step === 0 ?
          t('Base de recorridos únicos. Cada porcentaje compara con el paso anterior.','Unique journeys. Each percentage compares to the previous step.') :
          num(selected.lost) + t(' recorridos del paso anterior no llegaron aquí.',' journeys from the previous step did not reach this step.')}</span></div>
      </section>
      <section className="ci-panel">
        <div className="ci-head"><h2>{t('Pasarelas','Payment providers')} <Help label={t('Pasarelas','Payment providers')}
          es="Aquí se cuentan todos los intentos de pago iniciados en el período. Si alguien cancela y luego paga, verás dos intentos y una venta."
          en="This counts all payment attempts started in the period. If someone cancels and then pays, you will see two attempts and one sale." /></h2><Link className="ci-more" href={href('funnel','payments')}>{t('Detalle','Details')} <NorthEast /></Link></div>
        <div className="ci-grand">{num(data.attempts.total)} <small>{t('intentos','attempts')}</small></div>
        {payments.map(([key,es,english]) => <div key={key} className="ci-line"><span>{t(es,english)} {key === 'failed' && <Help label={t(es,english)}
          es="Incluye rechazos y errores, además de pagos devueltos o en disputa. Abre Detalle para distinguir los motivos."
          en="Includes declines and errors as well as refunds, chargebacks and disputes. Open Details to see the reasons." />}
          {key === 'pending' && <Help label={t(es,english)}
            es="Intentos abiertos o sin una respuesta final de la pasarela. Algunos pueden haber quedado abandonados."
            en="Open attempts or attempts awaiting a final response from the provider. Some may have been abandoned." />}</span><b>{num(data.attempts[key])}</b></div>)}
        <p className="ci-muted">{t('Ventas del período, con o sin recorrido','All sales, including unlinked journeys')} · {num(data.sales)}</p>
      </section>
    </div>
    {data.routes && <PurchasePaths routes={data.routes} sales={data.sales} en={en} />}
    <section className="ci-panel ci-stack">
      <h2>{t('Recorridos con cada interacción, sin exigir un orden','Journeys by interaction, in any order')} <Help label={t('Recorridos con cada interacción','Journeys by interaction')}
        es="Un recorrido agrupa acciones en una pestaña y cuenta una vez por interacción. Si la misma persona ve y pulsa una oferta, aparece en ambas filas. Sumar las filas contaría esa visita dos veces."
        en="A journey groups actions in a browser tab and counts once per interaction type. A visitor who views and clicks an offer appears in both rows. Adding those rows would count the visit twice." /></h2>
      <div className="ci-grid">{signals.map(([key,es,english])=><div className="ci-line" key={key}><span>{t(es,english)}
        {key === 'opened' && <Help label={t(es,english)}
          es="El navegador aceptó abrir el enlace entregado. Se mide desde esta actualización. MEGA no comunica si se completó la transferencia."
          en="The browser accepted navigation to the issued link. Tracking starts with this update. MEGA does not report transfer completion." />}
        {key === 'logins' && <Help label={t(es,english)}
          es="Recorridos donde una cuenta existente inició sesión con correo o Google. Se mide desde esta actualización."
          en="Journeys where an existing account signed in with email or Google. Tracking starts with this update." />}
        {key === 'errors' && <Help label={t(es,english)}
        es="Incluye límites de descarga, ventanas bloqueadas y fallos al pedir el enlace. La web no puede comprobar si el archivo terminó de descargarse desde MEGA."
        en="Includes download limits, blocked windows and link request errors. The site cannot verify whether the file finished downloading from MEGA." />}</span><b>{num(data.signals[key])}</b></div>)}</div>
    </section>
  </div>
}

export function Profit({data,en,href}) {
  const {t,cop,pct,when} = formats(en)
  const {totals, months, selected} = data
  return <div className="ci-stack">
    {selected && !selected.fullMonths && <>
      <section className="ci-panel ci-head">
        <div><h2>{t('Ingresos del período', 'Revenue for selected dates')} <Help label={t('Ingresos del período', 'Revenue for selected dates')}
          es="Suma los pagos completados entre las dos fechas seleccionadas. Los gastos se registran por mes. Para conocer el margen de un período elige meses completos ya cerrados."
          en="Completed payments within the selected dates. Costs are monthly. Select complete, closed months for the period margin." /></h2>
          <div className="ci-grand">{cop(selected.grossCop)} <small>COP · {selected.sales} {t('ventas','sales')}</small></div>
        </div>
        <span className="ci-muted">{t('Los gastos mensuales se muestran aparte.', 'Monthly expenses are shown separately.')}</span>
      </section>
      <h2>{t('Referencia mensual', 'Monthly reference')}</h2>
    </>}
    <div className="ci-note"><Info fontSize="small"/>{t('Meses calendario que toca el período. El mes actual incluye ingresos hasta hoy y los gastos registrados para todo el mes. Importes en COP.', 'Calendar months touched by the period. The current month includes sales to date and recorded costs for the whole month. Amounts in COP.')}</div>
    <div className="ci-kpis">
      <Kpi label={t('Ingresos de los meses','Monthly revenue')} value={cop(totals.grossCop)} note={totals.sales + t(' ventas',' sales')}
        es="Pagos completados durante los meses incluidos, expresados en pesos colombianos. Para los pagos en dólares se usa la conversión guardada con cada venta o la tasa de referencia si falta."
        en="Completed payments in the included months, in Colombian pesos. Dollar payments use each sale’s saved conversion or the reference rate when unavailable." />
      <Kpi label={t('Gastos registrados','Recorded costs')} value={totals.coveredMonths ? cop(totals.recordedCop) : '—'} note={totals.coveredMonths + ' / ' + months.length + t(' meses con datos',' months recorded')}
        es="Suma los gastos que anotaste. Un mes con datos tiene al menos un gasto registrado. Si faltan meses, la cifra solo cubre los disponibles."
        en="Adds the costs you entered. A recorded month has at least one expense. If any months are missing, the total only covers the available months." />
      <Kpi label={t('Resultado estimado','Estimated balance')} value={cop(totals.netCop)} change={totals.netCop} note={totals.netCop == null ? t('Faltan gastos','Missing costs') : t('Ingresos menos gastos','Revenue less costs')}
        es="A los ingresos se les restan los gastos registrados. Un valor negativo indica una pérdida. Para calcular el total hace falta algún gasto en cada mes. Las comisiones solo cuentan si las registraste."
        en="Recorded costs are deducted from revenue. A negative value indicates a loss. The total requires at least one cost in every month. Fees count only if you entered them." />
      <Kpi label={t('Margen estimado','Estimated margin')} value={pct(totals.margin)} note={t('Sobre ingresos brutos','On gross revenue')}
        es="Resultado dividido entre ingresos brutos. Un margen del 20 % significa que quedan 20 pesos de cada 100 facturados. Sin ingresos o con meses sin gastos registrados aparece una raya."
        en="Estimated balance divided by gross revenue. A 20% margin means you keep 20 pesos for every 100 in sales. A dash means revenue is zero or a month has no recorded costs." />
    </div>
    <section className="ci-panel ci-stack">
      <div className="ci-head"><h2>{t('Balance por mes','Monthly balance')} <Help label={t('Balance por mes','Monthly balance')}
        es="Si eliges del 25 de mayo al 5 de junio, aquí se incluyen mayo y junio completos hasta hoy. Abre el mes para ver los gastos. El símbolo ↻ identifica los que se repiten cada mes mientras estén vigentes."
        en="If you select May 25 through June 5, both calendar months are included up to today. Expand a month to see its costs. The ↻ symbol marks costs that recur each month while active." /></h2><Link className="ci-more" href={href('profit','expenses')}>{t('Gestionar gastos','Manage expenses')} <NorthEast/></Link></div>
      <div className="ci-table-wrap"><table className="ci-table ci-balance">
        <thead><tr>{[t('Mes y gastos','Month and expenses'),t('Ventas','Sales'),t('Ingresos','Revenue'),t('Gastos','Costs'),t('Resultado','Balance'),t('Margen','Margin')].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{[...months].reverse().map(m=><tr key={m.month}>
          <td>{m.items.length ? <details><summary>{when(m.month+'-01','month')}</summary>
            {m.items.map((item,i)=><p key={i}>{item.name} · {cop(item.amountCop)} {item.recurring ? '↻' : ''}</p>)}
          </details> : when(m.month+'-01','month')}</td>
          <td>{m.sales}</td><td>{cop(m.grossCop)}</td><td>{cop(m.expensesCop)}</td>
          <td className={m.netCop>0 ? 'ci-plus' : m.netCop<0 ? 'ci-minus' : ''}>{cop(m.netCop)}</td><td>{pct(m.margin)}</td>
        </tr>)}</tbody>
      </table></div>
      <small className="ci-muted">{t('Despliega un mes para ver sus gastos. Si faltan gastos no se calcula el resultado.','Expand a month to see its costs. Missing costs leave the balance uncalculated.')}</small>
    </section>
  </div>
}
