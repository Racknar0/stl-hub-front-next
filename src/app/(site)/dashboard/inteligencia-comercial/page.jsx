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
import { FIRST_REPORT_DATE, bogotaToday, dateWindow, tabDates, periodKey, loadPeriod, rememberPeriod, reportHref, reportPeriods, validDates } from '@/helpers/reportDates.mjs'
import useStore from '@/store/useStore'
import Help from '@/components/dashboard/DashboardHelp'
import { Summary, Funnel, Profit, PayPalRecovery } from './Overview'
import './Commerce.scss'

const loading = () => <LinearProgress />
const Catalog = dynamic(() => import('./Catalog'), { loading })
const Audience = dynamic(() => import('./Audience'), { loading })
const Reports = dynamic(() => import('./Reports'), { loading })
const GuestRegistrationReport = dynamic(() => import('./GuestRegistrationReport'), { loading })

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
const http = new HttpService()

function PeriodPicker({ dates, invalid, en, onApply, onRefresh }) {
  const [editing, setEditing] = useState(invalid)
  const [from, setFrom] = useState(dates.from)
  const [to, setTo] = useState(dates.to)
  const today = bogotaToday()
  const valid = validDates(from, to, today)
  const t = (es, english) => en ? english : es
  const open = () => {
    setFrom(dates.from)
    setTo(dates.to)
    setEditing(true)
  }
  const choose = value => {
    if (value === 'custom') return open()
    setEditing(false)
    onApply(dateWindow(value))
  }
  return <div className="ci-period">
    <div className="ci-actions">
      <div className="ci-switch" role="group" aria-label={t('Fechas rápidas', 'Quick dates')}>
        {reportPeriods.slice(0, 3).map(([value, es, english]) =>
          <button key={value} type="button" aria-pressed={!editing && dates.period === value}
            onClick={() => choose(value)}>{value === '3' ? t('3 días', '3 days') : t(es, english)}</button>)}
      </div>
      <select aria-label={t('Período', 'Reporting period')} className="ci-input" value={editing ? 'custom' : dates.period}
        onChange={e => choose(e.target.value)}>
        {reportPeriods.map(([key, es, english]) => <option key={key} value={key}>{t(es, english)}</option>)}
      </select>
      {!editing && dates.period === 'custom' && <button type="button" className="ci-btn" onClick={open}>{t('Editar fechas', 'Edit dates')}</button>}
      <button className="ci-btn" type="button" title={t('Actualizar', 'Refresh')} aria-label={t('Actualizar', 'Refresh')}
        onClick={onRefresh}><Refresh fontSize="small" /></button>
    </div>
    {editing && <form className="ci-calendar" onSubmit={e => {
      e.preventDefault()
      if (!valid) return
      setEditing(false)
      onApply({ period: 'custom', from, to })
    }}>
      <label>{t('Desde', 'From')}<input className="ci-input" type="date" required min={FIRST_REPORT_DATE} max={today}
        value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label>{t('Hasta', 'To')}<input className="ci-input" type="date" required min={FIRST_REPORT_DATE} max={today}
        value={to} onChange={e => setTo(e.target.value)} /></label>
      <button className="ci-btn ci-apply" disabled={!valid}>{t('Aplicar', 'Apply')}</button>
      <button type="button" className="ci-btn" onClick={() => invalid ? choose('30') : setEditing(false)}>{t('Cancelar', 'Cancel')}</button>
      {!valid && <small role="alert">{t('Elige fechas en orden desde el 1 de septiembre de 2025 hasta hoy.', 'Choose dates in order from September 1, 2025 through today.')}</small>}
    </form>}
  </div>
}

function Commerce() {
  const params = useSearchParams()
  const router = useRouter()
  const en = useResolvedLanguage() === 'en'
  const active = tabs.find(t => t[0] === params.get('tab')) || tabs[0]
  const tab = active[0]
  const userId = useStore(state => state.userId)
  const storageKey = periodKey(userId, 'tab', tab)
  const selected = tabDates(tab, params, loadPeriod(storageKey))
  const invalid = !selected
  const dates = selected || dateWindow('30')
  const { period, from, to } = dates
  const detail = params.get('view')
  const conversionReport = tab === 'funnel' && ['guest-registration', 'paypal-recovery'].includes(detail)
  const view = conversionReport || active[3] === detail ? detail : ''
  const charts = tab === 'traffic' || (!!view && !conversionReport)
  const report = conversionReport ? view : tab
  const [reload, refresh] = useState(0)
  const [response, setResponse] = useState(null)
  const [error, setError] = useState('')
  const key = [tab, view, period, from, to, invalid, reload].join('/')
  const href = (target, detail = '') => reportHref(target, detail, dates)
  const onRefresh = () => refresh(n => n + 1)
  const onApply = next => {
    rememberPeriod(storageKey, next)
    if (!invalid && reportHref(tab, view, next) === href(tab, view)) onRefresh()
    else router.replace(reportHref(tab, view, next), { scroll: false })
  }
  useEffect(() => {
    if (charts || invalid) { setResponse(null); return }
    const controller = new AbortController()
    setError('')
    http.getRaw('/metrics/commerce', { params: { tab: report, period, ...(period === 'custom' && { from, to }) }, signal: controller.signal, timeout: 45000, silent: true })
      .then(({data}) => {
        if (!data?.data || data.tab !== report) throw new Error('Invalid report')
        if (!controller.signal.aborted) setResponse({ ...data, key })
      })
      .catch(() => { if (!controller.signal.aborted) setError(key) })
    return () => controller.abort()
  }, [report, period, from, to, invalid, charts, key])

  const ready = response?.key === key
  const data = ready ? response.data : null
  const date = v => new Date(v + 'T12:00:00Z').toLocaleDateString(en ? 'en-US' : 'es-CO', { day: 'numeric', month: 'short', year:'numeric', timeZone:'America/Bogota' })
  const section = {
    overview: Summary, funnel: Funnel, profit: Profit, models: Catalog, demand: Catalog, reels: Audience, buyers: Audience,
    'guest-registration': GuestRegistrationReport, 'paypal-recovery': PayPalRecovery,
  }
  const Content = section[report]
  return (
    <div className="ci">
      <header className="ci-head ci-header">
        <h1><Insights />{en ? 'Commercial insights' : 'Inteligencia comercial'}</h1>
        <PeriodPicker key={key} dates={dates} invalid={invalid} en={en} onApply={onApply} onRefresh={onRefresh} />
      </header>
      <nav className="ci-tabs" aria-label={en ? 'Reports' : 'Informes'}>
        {tabs.map(t => <Link key={t[0]} href={t[0] === tab ? href(tab) : '/dashboard/inteligencia-comercial?tab=' + t[0]} scroll={false} aria-current={tab === t[0] ? 'page' : undefined}>{t[en ? 2 : 1]}</Link>)}
      </nav>
      <div className="ci-head ci-sub">
        {active[3] && <div className="ci-switch">
          <Link scroll={false} href={href(tab)} aria-current={!view ? 'page' : undefined}>{en ? 'Analysis' : 'Análisis'}</Link>
          {tab === 'funnel' && <Link scroll={false} href={href(tab, 'guest-registration')} aria-current={view === 'guest-registration' ? 'page' : undefined}>
            {en ? 'Sign-up A/B' : 'Registro A/B'}
          </Link>}
          <Link scroll={false} href={href(tab, active[3])} aria-current={view === active[3] ? 'page' : undefined}>{active[en ? 5 : 4]}</Link>
          {tab === 'funnel' && <Link scroll={false} href={href(tab, 'paypal-recovery')} aria-current={view === 'paypal-recovery' ? 'page' : undefined}>
            {en ? 'Recovered sales' : 'Ventas recuperadas'}
          </Link>}
        </div>}
        {!invalid && <small className="ci-muted">
          {date(from)}{from !== to && ' — ' + date(to)} · Bogotá
          {charts && (en ? ' · Local filters affect one chart' : ' · Cada filtro local cambia solo su informe')}
          <Help label={en ? 'Reporting period' : 'Período del informe'}
            es="Ambas fechas están incluidas. Hoy llega hasta el momento de consulta. Cada pestaña y gráfica recuerda su selección en este navegador. El total de usuarios, las conexiones de hoy, la meta y los gastos mensuales tienen su propio corte. Regalos usa días UTC."
            en="Both dates are included. Today runs up to the time of the query. Each tab and chart remembers its selection in this browser. Total users, today’s connections, the goal and monthly costs have separate windows. Giveaways use UTC dates." />
        </small>}
      </div>
      {invalid ? <Alert severity="warning">{en ? 'Invalid range. Check both dates and apply again.' : 'El rango del enlace no es válido. Revisa ambas fechas y pulsa Aplicar.'}</Alert>
        : charts ? <Reports key={key} view={view || 'traffic'} dates={dates} /> : error === key ?
        <Alert severity="error" action={<button className="ci-btn" onClick={() => refresh(n => n+1)}>{en ? 'Retry' : 'Reintentar'}</button>}>
          {en ? 'The report could not be loaded.' : 'No se pudo cargar el informe.'}
        </Alert> : ready ? <Content key={key} tab={tab} data={data} en={en} href={href} range={response.range} period={period} /> : <LinearProgress />}
    </div>
  )
}

export default function Page() {
  return <Suspense fallback={<LinearProgress />}><Commerce /></Suspense>
}
