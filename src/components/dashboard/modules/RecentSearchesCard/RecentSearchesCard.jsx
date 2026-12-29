'use client'

import React, { useState } from 'react'
import './RecentSearchesCard.scss'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'
import UserDetailModal from '../UserDetailModal/UserDetailModal'

const RecentSearchesCard = ({ dates }) => {
  const [open, setOpen] = useState(true)
  const [selectedUserId, setSelectedUserId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const { data: response, loading, error, t, locale } = useReportWindow(
    '/metrics/recent-searches?limit=50', dates, { fallback: null }
  )
  const data = response?.data || []
  const title = t('Últimas 50 búsquedas', 'Latest 50 searches')

  const handleUserClick = (userId) => {
    if (!userId) return
    setSelectedUserId(userId)
    setModalOpen(true)
  }

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <div className={`recent-searches-card ${open ? 'open' : 'collapsed'}`}>
        <div className="card-header">
          <h6>{title}<Help label={title} es="Cada fila es una consulta. Resultados indica cuántos modelos se encontraron y clics cuántas veces se abrieron resultados. El robot marca una búsqueda con IA." en="Each row is a query. Results counts matching models and clicks counts openings from those results. The robot marks an AI search." /></h6>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="summary-value">{loading ? '...' : error ? '—' : data.length}</span>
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
          <ul className="searches-list">
            {loading ? (
              <li className="search-item">{t('Cargando…', 'Loading…')}</li>
            ) : error || data.length === 0 ? (
              <li className="search-item" role="status">{error || t('No hay búsquedas en este período.', 'No searches this period.')}</li>
            ) : (
              data.map((it) => {
                const dateObj = new Date(it.createdAt)
                const timeStr = dateObj.toLocaleTimeString(locale, { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit' })
                const dateStr = dateObj.toLocaleDateString(locale, { timeZone: 'America/Bogota', day: '2-digit', month: 'short', year: 'numeric' })

                return (
                  <li key={it.id} className="search-item">
                    <div className="item-header">
                      <span className="query-text" title={it.query}>
                        {it.isAiSearch && <span className="ai-badge" title={t('Búsqueda IA', 'AI search')}>🤖</span>}
                        {it.query}
                      </span>
                      <span className="time">{timeStr} · {dateStr}</span>
                    </div>
                    <div className="item-footer">
                      <span className={`result-badge ${it.resultCount === 0 ? 'zero' : ''}`}>
                        {it.resultCount} {t('resultado', 'result')}{it.resultCount !== 1 ? 's' : ''}
                      </span>
                      {it.clickCount > 0 && (
                        <span className="click-badge">{it.clickCount} click{it.clickCount !== 1 ? 's' : ''}</span>
                      )}
                      {it.userEmail ? (
                        <span
                          className={`user-email ${it.userActive ? 'active' : 'inactive'}`}
                          onClick={() => handleUserClick(it.userId)}
                          role="button"
                          tabIndex={0}
                          title={t('Ver detalle del usuario', 'View user details')}
                        >
                          {it.userEmail}
                        </span>
                      ) : (
                        <span className="anon-label">{t('anónimo', 'anonymous')}</span>
                      )}
                    </div>
                  </li>
                )
              })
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

export default RecentSearchesCard
