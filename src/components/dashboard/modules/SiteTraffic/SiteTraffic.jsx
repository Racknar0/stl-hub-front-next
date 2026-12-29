"use client"
import React from 'react'
import './SiteTraffic.scss'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'

export default function SiteTraffic({ dates }) {
  const { data, loading, error, range, setRange, options, t, locale, bucket } = useReportWindow(
    '/metrics/site-visits', dates, { hourly: true }
  )
  const metric = key => loading ? '…' : error ? '—' : Number(data?.[key]?.[bucket] ?? 0).toLocaleString(locale)

  return (
    <div className="site-traffic-module">
      <div className="traffic-header flex-wrap gap-2">
        <h2>{t('Tráfico general', 'Site traffic')}</h2>
        <div className="range-controls flex-wrap">
          {options.map(([id, label]) => (
            <button key={id} type="button" className={`range-btn ${range === id ? 'active' : ''}`}
              aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>
          ))}
        </div>
      </div>
      {error && <p role="status">{error}</p>}

      <div className="traffic-grid">
        <div className="traffic-card pv">
          <div className="label">{t('Vistas de Página', 'Page views')}<Help label={t('Vistas de Página', 'Page views')} es="Veces que se abrió una página de la web. Si el mismo visitante abre cinco fichas, suma cinco vistas." en="Page openings on the site. One visitor opening five model pages adds five views." /></div>
          <div className="value">{metric('pv')}</div>
        </div>

        <div className="traffic-card sessions">
          <div className="label">{t('Sesiones Únicas', 'Unique sessions')}<Help label={t('Sesiones Únicas', 'Unique sessions')} es="Visitas distintas según el identificador de sesión. Abrir varias fichas dentro de una misma sesión cuenta una vez." en="Distinct session IDs recorded. Opening several models in one session counts once." /></div>
          <div className="value">{metric('sessions')}</div>
        </div>

        <div className="traffic-card visitors">
          <div className="label">{t('Visitantes Únicos', 'Unique visitors')}<Help label={t('Visitantes Únicos', 'Unique visitors')} es="Identificadores de navegador distintos durante el período. Una persona que entra desde el celular y el computador puede contar dos veces." en="Distinct browser IDs in this period. One person visiting from a phone and a laptop can count twice." /></div>
          <div className="value">{metric('visitors')}</div>
        </div>

        <div className="traffic-card downloads">
          <div className="label">{t('Descargas', 'Downloads')}<Help label={t('Descargas', 'Downloads')} es="Solicitudes de descarga del período. Pueden incluir varias del mismo usuario y no confirman que se haya completado la transferencia en MEGA." en="Download requests for the period. These can include multiple requests by one user. Transfer completion on MEGA is unknown." /></div>
          <div className="value">{metric('downloads')}</div>
        </div>
      </div>
    </div>
  )
}
