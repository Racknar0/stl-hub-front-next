'use client'

import React, { useState } from 'react'
import './RecentDownloadsCard.scss'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'
import UserDetailModal from '../UserDetailModal/UserDetailModal'

const RecentDownloadsCard = ({ dates }) => {
  const [open, setOpen] = useState(true)
  const [selectedUserId, setSelectedUserId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const { data: response, loading, error, t, locale } = useReportWindow(
    '/metrics/recent-downloads?limit=50', dates, { fallback: null, refreshOnUpload: true }
  )
  const data = response?.data || []
  const title = t('Últimas 50 descargas', 'Latest 50 downloads')

  const handleUserClick = (userId) => {
    if (!userId) return;
    setSelectedUserId(userId);
    setModalOpen(true);
  };

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <div className={`recent-downloads-card ${open ? 'open' : 'collapsed'}`}>
        <div className="card-header">
          <h6>{title}<Help label={title} es="Últimas solicitudes de descarga registradas, de la más reciente a la más antigua. Una cuenta puede aparecer varias veces. MEGA no confirma aquí si terminó la transferencia." en="Latest recorded download requests, newest first. Accounts may appear several times. MEGA does not confirm completed transfers here." /></h6>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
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
          <ul className="downloads-list">
            {loading ? (
              <li className="download-item">{t('Cargando…', 'Loading…')}</li>
            ) : error || data.length === 0 ? (
              <li className="download-item" role="status">{error || t('No hay descargas en este período.', 'No downloads this period.')}</li>
            ) : (
              data.map((it, idx) => {
                const dateObj = new Date(it.downloadedAt);
                const timeStr = dateObj.toLocaleTimeString(locale, { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit' });
                const dateStr = dateObj.toLocaleDateString(locale, { timeZone: 'America/Bogota', day: '2-digit', month: 'short', year: 'numeric' });
                
                return (
                <li key={idx} className="download-item">
                  <div className="item-header">
                    <span className="name" title={it.assetTitle}>{it.assetTitle}</span>
                    <span className="time">{timeStr} · {dateStr}</span>
                  </div>
                  <div className="item-footer">
                    <span 
                        className={`user-email ${it.userActive ? 'active' : 'inactive'}`} 
                        onClick={() => handleUserClick(it.userId)}
                        role="button"
                        tabIndex={0}
                        title={t('Ver detalle del usuario', 'View user details')}
                    >
                        {it.userEmail}
                    </span>
                  </div>
                </li>
              )})
            )}
          </ul>
        </div>
      </div>

      <UserDetailModal 
        open={modalOpen} 
        onClose={() => setModalOpen(false)} 
        userId={selectedUserId} 
      />
    </div>
  )
}

export default RecentDownloadsCard
