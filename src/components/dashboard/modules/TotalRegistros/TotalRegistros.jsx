"use client"
import React from 'react'
import './TotalRegistros.scss'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'

export default function TotalRegistros({ dates }) {
  const { data, loading, error, range, setRange, options, t, locale } = useReportWindow(
    '/metrics/registrations', dates, { refreshOnUpload: true }
  )
  const title = t('Total registros', 'Total sign-ups')

  return (
    <div className="stat-card total-registros">
      <div className="label">{title}<Help label={title}
        es="Cuentas creadas en las fechas elegidas, según la hora de Bogotá. El filtro de esta tarjeta solo cambia los registros."
        en="Accounts created during the selected dates in Bogotá time. This card’s filter affects sign-ups only." /></div>

      <div className="value">{loading ? '…' : error ? '—' : Number(data?.custom ?? 0).toLocaleString(locale)}</div>
      {error && <small role="status">{error}</small>}

      <div className="range-controls">
        {options.map(([id, label]) => (
          <button key={id} type="button" className={`range-btn ${range === id ? 'active' : ''}`}
            aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>
        ))}
      </div>
    </div>
  )
}
