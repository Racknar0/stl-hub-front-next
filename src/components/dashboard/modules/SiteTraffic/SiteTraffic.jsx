"use client"
import React, { useEffect, useState } from 'react'
import './SiteTraffic.scss'
import HttpService from '@/services/HttpService'
import Help from '@/components/dashboard/DashboardHelp'

export default function SiteTraffic() {
  const [range, setRange] = useState('hoy')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState({
    pv: { '30m': 0, '1h': 0, '3h': 0, '6h': 0, '12h': 0, 'hoy': 0, '2d': 0, '3d': 0, '7d': 0, '15d': 0, '1m': 0, '1y': 0, all: 0 },
    sessions: { '30m': 0, '1h': 0, '3h': 0, '6h': 0, '12h': 0, 'hoy': 0, '2d': 0, '3d': 0, '7d': 0, '15d': 0, '1m': 0, '1y': 0, all: 0 },
    visitors: { '30m': 0, '1h': 0, '3h': 0, '6h': 0, '12h': 0, 'hoy': 0, '2d': 0, '3d': 0, '7d': 0, '15d': 0, '1m': 0, '1y': 0, all: 0 },
    downloads: { '30m': 0, '1h': 0, '3h': 0, '6h': 0, '12h': 0, 'hoy': 0, '2d': 0, '3d': 0, '7d': 0, '15d': 0, '1m': 0, '1y': 0, all: 0 },
  })
  const http = new HttpService()

  useEffect(() => {
    let mounted = true
    const fetchMetrics = async () => {
      setLoading(true)
      try {
        const res = await http.getData('/metrics/site-visits')
        if (!mounted) return
        if (res.data && res.data.pv) {
          setData(res.data)
        }
      } catch (e) {
        console.error('SiteTraffic fetch error', e)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    fetchMetrics()
    return () => { mounted = false }
  }, [])

  const pv = loading ? '...' : (data.pv[range] || 0)
  const sessions = loading ? '...' : (data.sessions[range] || 0)
  const visitors = loading ? '...' : (data.visitors[range] || 0)
  const downloads = loading ? '...' : (data.downloads[range] || 0)

  return (
    <div className="site-traffic-module">
      <div className="traffic-header">
        <h2>Tráfico General</h2>
        <div className="range-controls">
          {['30m', '1h', '3h', '6h', '12h', 'hoy', '2d', '3d', '7d', '15d', '1m', '1y', 'all'].map((r) => (
            <button 
              key={r} 
              className={`range-btn ${r === range ? 'active' : ''}`} 
              onClick={() => setRange(r)}
            >
              {r === '30m' ? '30Min' : r === '1h' ? '1H' : r === '3h' ? '3H' : r === '6h' ? '6H' : r === '12h' ? '12H' : r === 'hoy' ? 'Hoy' : r === '2d' ? '2D' : r === '3d' ? '3D' : r === '7d' ? '7D' : r === '15d' ? '15D' : r === '1m' ? '1M' : r === '1y' ? '1A' : 'Todos'}
            </button>
          ))}
        </div>
      </div>

      <div className="traffic-grid">
        <div className="traffic-card pv">
          <div className="label">Vistas de Página<Help label="Vistas de Página" es="Veces que se abrió una página de la web. Si el mismo visitante abre cinco fichas, suma cinco vistas." en="Page openings on the site. One visitor opening five model pages adds five views." /></div>
          <div className="value">{pv === '...' ? '...' : Number(pv).toLocaleString()}</div>
        </div>

        <div className="traffic-card sessions">
          <div className="label">Sesiones Únicas<Help label="Sesiones Únicas" es="Visitas distintas según el identificador de sesión. Abrir varias fichas dentro de una misma sesión cuenta una vez." en="Distinct session IDs recorded. Opening several models in one session counts once." /></div>
          <div className="value">{sessions === '...' ? '...' : Number(sessions).toLocaleString()}</div>
        </div>

        <div className="traffic-card visitors">
          <div className="label">Visitantes Únicos<Help label="Visitantes Únicos" es="Identificadores de navegador distintos durante el período. Una persona que entra desde el celular y el computador puede contar dos veces." en="Distinct browser IDs in this period. One person visiting from a phone and a laptop can count twice." /></div>
          <div className="value">{visitors === '...' ? '...' : Number(visitors).toLocaleString()}</div>
        </div>

        <div className="traffic-card downloads">
          <div className="label">Descargas<Help label="Descargas" es="Solicitudes de descarga del período. Pueden incluir varias del mismo usuario y no confirman que se haya completado la transferencia en MEGA." en="Download requests for the period. These can include multiple requests by one user. Transfer completion on MEGA is unknown." /></div>
          <div className="value">{downloads === '...' ? '...' : Number(downloads).toLocaleString()}</div>
        </div>
      </div>
    </div>
  )
}
