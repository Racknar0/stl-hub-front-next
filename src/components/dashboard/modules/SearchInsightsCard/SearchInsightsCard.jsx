'use client'

import React, { useMemo, useState } from 'react'
import './SearchInsightsCard.scss'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'

const SearchInsightsCard = ({ dates }) => {
  const { data, loading, error, range, setRange, options, t, locale } = useReportWindow(
    '/metrics/search-insights', dates, { fallback: '7' }
  )
  const number = value => Number(value ?? 0).toLocaleString(locale)
  const views = [['top', t('Frecuentes', 'Popular')], ['zero', t('Sin resultados', 'No results')], ['clicks', t('Clics', 'Clicks')]]
  const [view, setView] = useState('top') // top | zero | clicks
  const [open, setOpen] = useState(true)
  const bucket = data?.custom

  const items = useMemo(() => {
    if (loading || !bucket) return []
    if (view === 'zero') return bucket.zeroQueries || []
    if (view === 'clicks') return bucket.topClickedAssets || []
    return bucket.topQueries || []
  }, [bucket, loading, view])

  const title = t('Búsquedas', 'Searches')
  const total = view === 'clicks' ? bucket?.totals?.clicks : bucket?.totals?.searches
  const countLabel = view === 'clicks' ? t('Clics', 'Clicks') : view === 'zero' ? t('Sin resultados', 'No results') : t('Veces', 'Count')

  return (
    <section className={`search-insights-card ${open ? 'open' : 'collapsed'}`}>
      <div className="card-header">
        <h6>{title}<Help label={title}
          es="Frecuentes agrupa las consultas sin distinguir mayúsculas ni tildes. Sin resultados muestra las que no encontraron modelos. Clics ordena los modelos que se abrieron desde el buscador."
          en="Popular groups queries regardless of case or accents. No results lists searches with no matches. Clicks ranks models opened from search." /></h6>
        <div className="search-summary">
          <span>{view === 'clicks' ? t('Clics totales', 'Total clicks') : t('Consultas totales', 'Total searches')}</span>
          <span className="summary-value">{loading ? '…' : error ? '—' : number(total)}</span>
          <button type="button" className="collapse-btn" aria-expanded={open}
            aria-label={open ? t('Contraer búsquedas', 'Collapse searches') : t('Expandir búsquedas', 'Expand searches')}
            onClick={() => setOpen(v => !v)}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
      {open && <div className="card-body">
        <div className="range-controls">
          {[[options, range, setRange, t('Período', 'Period')], [views, view, setView, t('Tipo de informe', 'Report type')]].map(([choices, active, setActive, label]) =>
            <div className="group" key={label} role="group" aria-label={label}>
              {choices.map(([id, text]) => <button key={id} type="button"
                className={`range-btn ${active === id ? 'active' : ''}`} aria-pressed={active === id}
                onClick={() => setActive(id)}>{text}</button>)}
            </div>)}
        </div>
        <div className="search-results" key={range + view}>
          <table aria-label={title}>
            <thead><tr>
              <th scope="col">{view === 'clicks' ? t('Modelo', 'Model') : t('Consulta', 'Query')}</th>
              <th scope="col">{countLabel}</th>
              {view === 'top' && <>
                <th scope="col">{t('IA','AI')}<Help label={t('Búsquedas con IA','AI searches')}
                  es="Veces que se usó la búsqueda con inteligencia artificial para ese término. El desglose disponible cubre las 60 consultas con IA más frecuentes."
                  en="Searches using AI for this term. The breakdown covers the 60 most frequent AI queries." /></th>
                <th scope="col">{t('Sin resultados','No results')}<Help label={t('Sin resultados','No results')}
                  es="Veces que el término devolvió cero modelos. El desglose cubre las 30 consultas sin resultados más frecuentes."
                  en="Times this term returned zero models. This breakdown covers the 30 most frequent queries with no results." /></th>
                <th scope="col">{t('Promedio','Average')}<Help label={t('Promedio de resultados','Average results')}
                  es="Modelos encontrados por búsqueda. Si una consulta encontró 10 modelos una vez y 20 la siguiente, el promedio es 15."
                  en="Models found per search. If a query found 10 models once and 20 the next time, its average is 15." /></th>
                <th scope="col">{t('Clics','Clicks')}<Help label={t('Clics en resultados','Result clicks')}
                  es="Aperturas de modelos desde estos resultados. Una sola búsqueda puede generar varios clics."
                  en="Model openings from these results. One search can generate several clicks." /></th>
              </>}
            </tr></thead>
            <tbody>
              {loading || error || !items.length ? <tr><td colSpan={view === 'top' ? 6 : 2} role="status">
                {loading ? t('Cargando…','Loading…') : error || t('Sin datos para este período.','No data for this period.')}
              </td></tr> : items.map(item => <tr key={view === 'clicks' ? item.assetId : item.query}>
                <th scope="row">{view === 'clicks' ? item.title : item.query}</th>
                <td>{number(item.count)}</td>
                {view === 'top' && <>
                  <td>{number(item.aiCount)}</td>
                  <td className={item.zeroCount > 0 ? 'search-misses' : undefined}>{number(item.zeroCount)}</td>
                  <td>{number(item.avgResults)}</td>
                  <td>{number(item.clicks)}</td>
                </>}
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>}
    </section>
  )
}

export default SearchInsightsCard
