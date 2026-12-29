'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import NorthEast from '@mui/icons-material/NorthEastRounded'
import Info from '@mui/icons-material/InfoOutlined'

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

function Kpi({ label, value, change, note }) {
  return <div className="ci-kpi"><span>{label}</span><strong>{value}</strong>
    <small className={change > 0 ? 'ci-plus' : change < 0 ? 'ci-minus' : 'ci-muted'}>{note}</small></div>
}

function Trend({ data, en, days }) {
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
      <select className="ci-input" value={metric} onChange={e=>setMetric(e.target.value)} aria-label={t('Indicador','Metric')}>
        {Object.entries(label).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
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
    <small className="ci-muted">{t('Comparado con los ','Compared with the prior ')}{days}{t(' días anteriores. Hoy sigue en curso.', ' days. Today is incomplete.')}</small>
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
      <Kpi label={t('Facturación bruta','Gross revenue')} value={usd(c.grossUsd)} {...delta('grossUsd',usd)} />
      <Kpi label={t('Ventas','Sales')} value={num(c.sales)} {...delta('sales')} />
      <Kpi label={t('Compradores','Buyers')} value={num(c.buyers)} {...delta('buyers')} />
      <Kpi label={t('Registros','Sign-ups')} value={num(c.registrations)} {...delta('registrations')} />
      <Kpi label={t('Registro a compra','Sign-up to sale')} value={pct(c.conversion)} {...delta('conversion',v=>num(v,2)+' pp')} />
    </div>
    <div className="ci-hero">
      <Trend data={data} en={en} days={range.days}/>
      <section className="ci-panel ci-goal">
        <div className="ci-head"><h2>{t('Meta mensual','Monthly goal')}</h2><span className="ci-pill">{when(g.month + '-01','month')}</span></div>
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
        <div className="ci-head"><h2>{t('Quién compra','Buyer mix')}</h2><Link className="ci-more" href={href('buyers')}>{t('Ver recorridos','Journeys')} <NorthEast /></Link></div>
        <div className="ci-mix"><span style={{width:(c.buyers ? 100*c.newBuyers/c.buyers : 0)+'%'}}/><span style={{width:(c.buyers ? 100*c.returningBuyers/c.buyers : 0)+'%'}}/></div>
        <div className="ci-head"><span>{t('Nuevos','New')} <b>{c.newBuyers}</b></span><span>{t('Con compra previa','Previous buyers')} <b>{c.returningBuyers}</b></span></div>
        <small className="ci-muted">{t('Valor medio por venta en COP','Average order in COP')} · {cop(c.averageCop)}</small>
      </section>
      <section className="ci-panel ci-stack">
        <div className="ci-head"><h2>{t('Seguimiento comercial','Tracking coverage')}</h2><Link className="ci-more" href={href('funnel')}>{t('Ver embudo','Funnel')} <NorthEast /></Link></div>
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

export function Funnel({data, en, href}) {
  const {t, num, pct} = formats(en)
  const [direct, setDirect] = useState(false)
  const rows = direct ? data.directStages : data.stages
  const [step, selectStep] = useState(0)
  const selected = rows[step]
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
    ['errors','Errores de descarga','Download errors'],
  ]
  const payments = [['approved','Aprobados','Approved'],['cancelled','Cancelados','Cancelled'],['failed','Fallidos','Failed'],['pending','Pendientes','Pending']]
  return <div className="ci-stack">
    <Coverage coverage={data.coverage} en={en} />
    <div className="ci-hero">
      <section className="ci-panel ci-stack">
        <div className="ci-head">
          <h2>{t('Embudo de compra','Purchase funnel')}</h2>
          <div className="ci-switch">{[false,true].map(flag => <button key={String(flag)} aria-pressed={flag===direct} onClick={()=>{setDirect(flag);selectStep(0)}}>
            {flag ? t('Desde precios','From pricing') : t('Desde el modelo','From a model')}
          </button>)}</div>
        </div>
        <p className="ci-muted">{direct ? t('Incluye todos los orígenes que llegaron a precios.','Includes every source that reached pricing.') :
          t('Los primeros cuatro pasos deben ocurrir en la misma ficha y en orden.','The first four steps must happen on the same model in order.')}</p>
        {rows.map((row,i) => <button key={row.key} className="ci-stage" aria-pressed={step===i} onClick={()=>selectStep(i)}>
          <span>{names[row.key]}</span>
          <span className="ci-rail"><i style={{width:100*row.count/(rows[0].count||1)+'%'}}/></span>
          <b>{num(row.count)}</b><small>{pct(row.rate)}</small>
        </button>)}
        <div className="ci-note">{names[selected.key]} · {step === 0 ?
          t('Base de recorridos únicos. Cada porcentaje compara con el paso anterior.','Unique journeys. Each percentage compares to the previous step.') :
          num(selected.lost) + t(' recorridos del paso anterior no llegaron aquí.',' journeys from the previous step did not reach this step.')}</div>
      </section>
      <section className="ci-panel">
        <div className="ci-head"><h2>{t('Pasarelas','Payment providers')}</h2><Link className="ci-more" href={href('funnel','payments')}>{t('Detalle','Details')} <NorthEast /></Link></div>
        <div className="ci-grand">{num(data.attempts.total)} <small>{t('intentos','attempts')}</small></div>
        {payments.map(([key,es,english]) => <div key={key} className="ci-line"><span>{t(es,english)}</span><b>{num(data.attempts[key])}</b></div>)}
        <p className="ci-muted">{t('Ventas del período, con o sin recorrido','All sales, including unlinked journeys')} · {num(data.sales)}</p>
      </section>
    </div>
    <section className="ci-panel ci-stack">
      <h2>{t('Recorridos con cada interacción, sin exigir un orden','Journeys by interaction, in any order')}</h2>
      <div className="ci-grid">{signals.map(([key,es,english])=><div className="ci-line" key={key}><span>{t(es,english)}</span><b>{num(data.signals[key])}</b></div>)}</div>
    </section>
  </div>
}

export function Profit({data,en,href}) {
  const {t,cop,pct,when} = formats(en)
  const {totals,months} = data
  return <div className="ci-stack">
    <div className="ci-note"><Info fontSize="small"/>{t('Meses calendario que toca el período. El mes actual incluye ingresos hasta hoy y los gastos registrados para todo el mes. Importes en COP.', 'Calendar months touched by the period. The current month includes sales to date and recorded costs for the whole month. Amounts in COP.')}</div>
    <div className="ci-kpis">
      <Kpi label={t('Ingresos','Revenue')} value={cop(totals.grossCop)} note={totals.sales + t(' ventas',' sales')}/>
      <Kpi label={t('Gastos registrados','Recorded costs')} value={totals.coveredMonths ? cop(totals.recordedCop) : '—'} note={totals.coveredMonths + ' / ' + months.length + t(' meses con datos',' months recorded')}/>
      <Kpi label={t('Resultado estimado','Estimated balance')} value={cop(totals.netCop)} change={totals.netCop} note={totals.netCop == null ? t('Faltan gastos','Missing costs') : t('Ingresos menos gastos','Revenue less costs')}/>
      <Kpi label={t('Margen estimado','Estimated margin')} value={pct(totals.margin)} note={t('Sobre ingresos brutos','On gross revenue')}/>
    </div>
    <section className="ci-panel ci-stack">
      <div className="ci-head"><h2>{t('Balance por mes','Monthly balance')}</h2><Link className="ci-more" href={href('profit','expenses')}>{t('Gestionar gastos','Manage expenses')} <NorthEast/></Link></div>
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
