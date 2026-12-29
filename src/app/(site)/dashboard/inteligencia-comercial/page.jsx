'use client'

import React, { Suspense, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Alert, LinearProgress } from '@mui/material'
import Refresh from '@mui/icons-material/RefreshRounded'
import Insights from '@mui/icons-material/InsightsRounded'
import HttpService from '@/services/HttpService'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import Help from '@/components/dashboard/DashboardHelp'
import { Summary, Funnel, Profit } from './Overview'
import './Commerce.scss'

const loading = () => <LinearProgress />
const Catalog = dynamic(() => import('./Catalog'), { loading })
const Audience = dynamic(() => import('./Audience'), { loading })
const Reports = dynamic(() => import('./Reports'), { loading })

const tabs = [
  ['overview','Resumen','Overview'],
  ['traffic','Tráfico','Traffic'],
  ['funnel','Conversión','Conversion','payments','Intentos de pago','Payment attempts'],
  ['models','Modelos','Models','downloads','Descargas','Downloads'],
  ['demand','Oportunidades','Opportunities','searches','Búsquedas','Searches'],
  ['reels','Reels y redes','Reels & social','social','Redes sociales','Social media'],
  ['buyers','Compradores','Buyers'],
  ['profit','Rentabilidad','Profitability','expenses','Ventas y gastos','Sales & expenses'],
]
const ranges = [['month','Este mes','This month'],['7','7 días','7 days'],['30','30 días','30 days'],['90','90 días','90 days'],['365','365 días','365 days'],['all','Histórico','All time']]
const base = '/dashboard/inteligencia-comercial'
const http = new HttpService()

function Commerce() {
  const params = useSearchParams()
  const router = useRouter()
  const en = useResolvedLanguage() === 'en'
  const active = tabs.find(t => t[0] === params.get('tab')) || tabs[0]
  const tab = active[0]
  const period = ranges.some(r => r[0] === params.get('period')) ? params.get('period') : '30'
  const view = active[3] && active[3] === params.get('view') ? active[3] : ''
  const charts = tab === 'traffic' || !!view
  const [reload, refresh] = useState(0)
  const [response, setResponse] = useState(null)
  const [error, setError] = useState('')
  const key = [tab, view, period, reload].join('-')
  const href = (target, detail = '', range = period) => base + '?tab=' + target + '&period=' + range + (detail ? '&view=' + detail : '')
  useEffect(() => {
    if (charts) { setResponse(null); return }
    const controller = new AbortController()
    setError('')
    http.getRaw('/metrics/commerce', { params: { tab, period }, signal: controller.signal, timeout: 45000, silent: true })
      .then(({data}) => {
        if (!data?.data || data.tab !== tab) throw new Error('Invalid report')
        if (!controller.signal.aborted) setResponse({ ...data, key })
      })
      .catch(() => { if (!controller.signal.aborted) setError(key) })
    return () => controller.abort()
  }, [tab, period, charts, key])

  const ready = response?.key === key
  const data = ready ? response.data : null
  const date = v => new Date(v).toLocaleDateString(en ? 'en-US' : 'es-CO', { day: 'numeric', month: 'short', year:'numeric', timeZone:'America/Bogota' })
  const section = {
    overview: Summary, funnel: Funnel, profit: Profit, models: Catalog, demand: Catalog, reels: Audience, buyers: Audience,
  }
  const Content = section[tab]
  return (
    <div className="ci">
      <header className="ci-head ci-header">
        <h1><Insights />{en ? 'Commercial insights' : 'Inteligencia comercial'}</h1>
        <div className="ci-actions">
          {!charts && <select aria-label={en ? 'Reporting period' : 'Período'} className="ci-input" value={period} onChange={e => router.replace(href(tab,'',e.target.value), {scroll:false})}>
            {ranges.map(r => <option key={r[0]} value={r[0]}>{r[en ? 2 : 1]}</option>)}
          </select>}
          <button className="ci-btn" title={en ? 'Refresh' : 'Actualizar'} aria-label={en ? 'Refresh' : 'Actualizar'} onClick={() => refresh(n => n+1)}><Refresh fontSize="small" /></button>
        </div>
      </header>
      <nav className="ci-tabs" aria-label={en ? 'Reports' : 'Informes'}>
        {tabs.map(t => <Link key={t[0]} href={href(t[0])} scroll={false} aria-current={tab === t[0] ? 'page' : undefined}>{t[en ? 2 : 1]}</Link>)}
      </nav>
      <div className="ci-head ci-sub">
        {active[3] && <div className="ci-switch">
          <Link scroll={false} href={href(tab)} aria-current={!view ? 'page' : undefined}>{en ? 'Analysis' : 'Análisis'}</Link>
          <Link scroll={false} href={href(tab, active[3])} aria-current={view ? 'page' : undefined}>{active[en ? 5 : 4]}</Link>
        </div>}
        <small className="ci-muted">{charts ? (en ? 'Each chart has its own date controls.' : 'Cada informe conserva sus propios filtros de fecha.') : ready ?
          date(tab === 'profit' ? data.months[0].month + '-01T05:00:00Z' : response.range.start) + ' — ' + date(+new Date(response.range.end)-1) + '  ·  Bogotá' : ''}
          {charts ? <Help label={en ? 'Date filters' : 'Filtros de fecha'}
            es="Cambiar la fecha de una gráfica solo modifica esa gráfica. Para comparar dos, elige el mismo intervalo en ambas. D son días, W semanas, M meses y A o Y años."
            en="Each chart has its own date range. Choose the same range on both charts to compare them. D means days, W weeks, M months and A or Y years." />
            : ready && <Help label={en ? 'Reporting period' : 'Período del informe'}
              es="Las fechas siguen la hora de Bogotá e incluyen hoy hasta este momento. Histórico usa los datos disponibles de cada indicador. Las interacciones nuevas solo se cuentan desde que se activó su medición."
              en="Dates use Bogotá time and include today so far. All time uses each metric’s available history. New interactions only count from the day tracking started." />}
        </small>
      </div>
      {charts ? <Reports key={key} view={view || 'traffic'} en={en} /> : error === key ?
        <Alert severity="error" action={<button className="ci-btn" onClick={() => refresh(n => n+1)}>{en ? 'Retry' : 'Reintentar'}</button>}>
          {en ? 'The report could not be loaded.' : 'No se pudo cargar el informe.'}
        </Alert> : ready ? <Content key={key} tab={tab} data={data} en={en} href={href} range={response.range} period={period} /> : <LinearProgress />}
    </div>
  )
}

export default function Page() {
  return <Suspense fallback={<LinearProgress />}><Commerce /></Suspense>
}
