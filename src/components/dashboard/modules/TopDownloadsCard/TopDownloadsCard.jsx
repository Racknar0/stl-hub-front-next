'use client'

import React, { useState } from 'react'
import './TopDownloadsCard.scss'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'

const TopDownloadsCard = ({ dates }) => {
  const [open, setOpen] = useState(true)
  const { data, loading, error, range, setRange, options, t, locale } = useReportWindow(
    '/metrics/top-downloads', dates, { refreshOnUpload: true }
  )
  const title = t('Modelos más descargados', 'Top downloads')
  const items = data?.custom || []
  const total = items.reduce((s, it) => s + (it.count || 0), 0)

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <div style={{ width: '100%', height: '100%' }}>

        <div className={`top-downloads-card ${open ? 'open' : 'collapsed'}`}>
          <div className="card-header">
            <h6>{title}<Help label={title} es="Modelos ordenados por solicitudes de descarga del período. El número superior suma las solicitudes de la lista. Un usuario puede pedir varios enlaces." en="Models ranked by recorded download requests in this period. The number at the top adds the requests in the list. One user can request several links." /></h6>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <div style={{textAlign:'right',marginLeft:8}}>
                <div className="summary-value">{loading ? '...' : error ? '—' : total.toLocaleString(locale)}</div>
              </div>
              <button
                type="button"
                className="collapse-btn"
                aria-expanded={open}
                aria-label={open ? t('Contraer', 'Collapse') : t('Expandir', 'Expand')}
                onClick={() => setOpen((v) => !v)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={open ? 'rot-0' : 'rot-180'}>
                  <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>

          <div className="card-body">
            <div className="range-controls flex-wrap">
              {options.map(([id, label]) => (
                <button key={id} type="button" className={`range-btn ${range === id ? 'active' : ''}`}
                  aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>
              ))}
            </div>

            <ul className="downloads-list" style={{marginTop:8}}>
              {loading ? (
                <li className="download-item">{t('Cargando…', 'Loading…')}</li>
              ) : error || !items.length ? (
                <li className="download-item" role="status">{error || t('Sin descargas en este período.', 'No downloads this period.')}</li>
              ) : (
                items.map((it, idx) => (
                  <li key={idx} className="download-item d-flex justify-content-between align-items-center">
                    <span className="name">{it.name}</span>
                    <span className="count">{it.count.toLocaleString(locale)}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>

    </div>
  )
}

export default TopDownloadsCard
