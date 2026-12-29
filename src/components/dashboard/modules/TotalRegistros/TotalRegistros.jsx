"use client"
import React, { useEffect, useState } from 'react'
import './TotalRegistros.scss'
import HttpService from '@/services/HttpService'
import Help from '@/components/dashboard/DashboardHelp'

export default function TotalRegistros({ value }) {
  const [range, setRange] = useState('1d')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState({ '1d': 0, '1w': 0, '1m': 0, '1y': 0, all: value || 0 })
  const http = new HttpService()

  useEffect(() => {
    let mounted = true
    const fetchMetrics = async () => {
      setLoading(true)
      try {
        const res = await http.getData('/metrics/registrations')
        if (!mounted) return
        setData(res.data || { '1d': 0, '1w': 0, '1m': 0, '1y': 0, all: 0 })
      } catch (e) {
        console.error('TotalRegistros fetch error', e)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    fetchMetrics()
    const onUploaded = () => fetchMetrics()
    window.addEventListener('assets:uploaded', onUploaded)
    return () => { mounted = false; window.removeEventListener('assets:uploaded', onUploaded) }
  }, [])

  const VALUES = loading ? { '1d':'...', '1w':'...', '1m':'...', '1y':'...', all:'...' } : data

  return (
    <div className="stat-card total-registros">
      <div className="label">Total registros<Help label="Total registros" es="Cuentas creadas en el período elegido aquí. 1d es hoy en Bogotá, 1w son 7 días, 1m son 30, 1y son 365 y all muestra todas las cuentas." en="Accounts created during this card’s selected period. 1d is today in Bogotá, 1w covers 7 days, 1m covers 30, 1y covers 365 and all includes every account." /></div>

      <div className="value">{(VALUES[range] === '...' ? '...' : Number(VALUES[range]).toLocaleString())}</div>

      <div className="range-controls">
        {['1d','1w','1m','1y','all'].map((r) => (
          <button key={r} className={`range-btn ${r === range ? 'active' : ''}`} onClick={() => setRange(r)}>{r}</button>
        ))}
      </div>
    </div>
  )
}
