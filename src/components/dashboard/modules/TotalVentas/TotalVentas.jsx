"use client"
import React, { useEffect, useMemo, useState } from 'react'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import '../TopDownloadsCard/TopDownloadsCard.scss'
import HttpService from '@/services/HttpService'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const CHART_MONTHS = 6
const TIME_ZONE = 'America/Bogota'

const EMPTY_DATA = {
  currency: 'COP',
  totals: { '1d': 0, '1w': 0, '1m': 0, '1y': 0, all: 0 },
  items: { '1d': [], '1w': [], '1m': [], '1y': [], all: [] },
}

const formatCop = (value) => {
  const amount = Number(value || 0)
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

const formatDate = (value) => {
  try {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(value))
  } catch {
    return String(value || '')
  }
}

/** Año y mes en hora de Colombia: '2026-12' */
const monthKey = (date) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: TIME_ZONE })
  .format(date).slice(0, 7)

/** Suma las ventas de cada uno de los últimos meses; los meses sin ventas quedan en 0. */
const groupByMonth = (sales) => {
  const [year, month] = monthKey(new Date()).split('-').map(Number)
  const months = Array.from({ length: CHART_MONTHS }, (_, i) => {
    const date = new Date(Date.UTC(year, month - CHART_MONTHS + i, 1))
    return {
      key: date.toISOString().slice(0, 7),
      label: new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', ''),
      total: 0,
      count: 0,
    }
  })
  const byKey = new Map(months.map((m) => [m.key, m]))
  sales.forEach((sale) => {
    const date = new Date(sale.createdAt || sale.date)
    const entry = Number.isNaN(date.getTime()) ? null : byKey.get(monthKey(date))
    if (!entry) return
    entry.total += Number(sale.amountCop || 0)
    entry.count += 1
  })
  return months
}

export default function TotalVentas() {
  const [view, setView] = useState('chart')
  const [range, setRange] = useState('all')
  const [open, setOpen] = useState(true)
  const [loading, setLoading] = useState(false)
  const [salesData, setSalesData] = useState(EMPTY_DATA)

  useEffect(() => {
    let mounted = true
    const http = new HttpService()

    const fetchSales = async () => {
      setLoading(true)
      try {
        const res = await http.getData('/metrics/sales')
        if (!mounted) return

        const payload = res?.data || {}
        setSalesData({
          currency: String(payload?.currency || 'COP').toUpperCase(),
          totals: {
            '1d': Number(payload?.totals?.['1d'] || 0),
            '1w': Number(payload?.totals?.['1w'] || 0),
            '1m': Number(payload?.totals?.['1m'] || 0),
            '1y': Number(payload?.totals?.['1y'] || 0),
            all: Number(payload?.totals?.all || 0),
          },
          items: {
            '1d': Array.isArray(payload?.items?.['1d']) ? payload.items['1d'] : [],
            '1w': Array.isArray(payload?.items?.['1w']) ? payload.items['1w'] : [],
            '1m': Array.isArray(payload?.items?.['1m']) ? payload.items['1m'] : [],
            '1y': Array.isArray(payload?.items?.['1y']) ? payload.items['1y'] : [],
            all: Array.isArray(payload?.items?.all) ? payload.items.all : [],
          },
        })
      } catch (e) {
        console.error('TotalVentas fetch error', e)
        if (mounted) setSalesData(EMPTY_DATA)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    fetchSales()
    return () => { mounted = false }
  }, [])

  const items = salesData.items?.[range] || []
  const months = useMemo(() => groupByMonth(salesData.items?.all || []), [salesData])
  const totalAmount = view === 'chart'
    ? months.reduce((sum, m) => sum + m.total, 0)
    : Number(salesData.totals?.[range] || 0)

  const chartData = {
    // Dos líneas por barra: mes e importe
    labels: months.map((m) => [m.label, formatCop(m.total)]),
    datasets: [{
      label: 'Ventas',
      data: months.map((m) => m.total),
      backgroundColor: 'rgba(56, 189, 248, 0.75)',
      hoverBackgroundColor: 'rgba(56, 189, 248, 1)',
      borderRadius: 4,
      maxBarThickness: 48,
    }],
  }
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: ([item]) => months[item.dataIndex].label,
          label: ({ dataIndex }) => {
            const { total, count } = months[dataIndex]
            return `${formatCop(total)} · ${count} ${count === 1 ? 'venta' : 'ventas'}`
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 11 }, maxRotation: 0, autoSkip: false } },
      y: { display: false, beginAtZero: true },
    },
  }

  return (
    <div className={`top-downloads-card ${open ? 'open' : 'collapsed'}`} style={{ width: '100%', height: '100%' }}>
      <div className="card-header">
        <h6>Total ventas</h6>
        <div style={{display:'flex',alignItems:'center',gap:8}}>
          <div style={{textAlign:'right',marginLeft:8}}>
            <div className="summary-value">{loading ? '...' : formatCop(totalAmount)}</div>
          </div>
          <button
            type="button"
            className="collapse-btn"
            aria-expanded={open}
            aria-label={open ? 'Contraer' : 'Expandir'}
            onClick={() => setOpen(v => !v)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={open ? 'rot-0' : 'rot-180'}>
              <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="card-body">
        <div className="range-controls" role="tablist" aria-label="Vista de ventas">
          {[['chart', 'Por mes'], ['list', 'Lista']].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              className={`range-btn ${view === key ? 'active' : ''}`}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {view === 'chart' ? (
          <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 170, marginTop: 8 }}>
            <Bar data={chartData} options={chartOptions} role="img" aria-label="Ventas de los últimos 6 meses" />
          </div>
        ) : (
          <>
            <div className="range-controls">
              {['1d','1w','1m','1y','all'].map(r => (
                <button key={r} className={`range-btn ${r === range ? 'active' : ''}`} onClick={() => setRange(r)}>{r}</button>
              ))}
            </div>

            <ul className="downloads-list" style={{marginTop:8}}>
              {items.map((it, idx) => (
                <li key={`${it.id || 'p'}-${idx}`} className="download-item d-flex justify-content-between align-items-center">
                  <div className="d-flex flex-column">
                    <div className="name">{it.method}</div>
                    <div className="meta sales-meta">
                      <span className="sale-date">{formatDate(it.createdAt || it.date)}</span>
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <div className="count fw-bold">{formatCop(it.amountCop)}</div>
                  </div>
                </li>
              ))}
              {!loading && items.length === 0 && (
                <li className="download-item d-flex justify-content-between align-items-center">
                  <div className="name">No hay ventas en este rango</div>
                </li>
              )}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
