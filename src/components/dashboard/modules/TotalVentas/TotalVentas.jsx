"use client"
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import '../TopDownloadsCard/TopDownloadsCard.scss'
import HttpService from '@/services/HttpService'
import Help from '@/components/dashboard/DashboardHelp'
import ExpensesModal from './ExpensesModal'
import { balanceLabel, buildMonths, formatCop } from './salesMonths'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const COLORS = {
  expenses: 'rgba(148, 163, 184, 0.35)',
  pending: 'rgba(56, 189, 248, 0.85)',
  covered: 'rgba(34, 197, 94, 0.85)',
}

const EMPTY_DATA = {
  currency: 'COP',
  totals: { '1d': 0, '1w': 0, '1m': 0, '1y': 0, all: 0 },
  items: { '1d': [], '1w': [], '1m': [], '1y': [], all: [] },
}

const formatDate = (value) => {
  try {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(value))
  } catch {
    return String(value || '')
  }
}

export default function TotalVentas() {
  const [view, setView] = useState('chart')
  const [range, setRange] = useState('all')
  const [open, setOpen] = useState(true)
  const [loading, setLoading] = useState(false)
  const [salesData, setSalesData] = useState(EMPTY_DATA)
  const [expenses, setExpenses] = useState([])
  const [expensesOpen, setExpensesOpen] = useState(false)

  const loadExpenses = useCallback(async () => {
    const res = await new HttpService().getData('/metrics/expenses')
    setExpenses(Array.isArray(res?.data?.expenses) ? res.data.expenses : [])
  }, [])

  useEffect(() => {
    loadExpenses().catch((e) => console.error('TotalVentas expenses error', e))
  }, [loadExpenses])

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
  const months = useMemo(() => buildMonths(salesData.items?.all || [], expenses), [salesData, expenses])
  const totalAmount = view === 'chart'
    ? months.reduce((sum, m) => sum + m.total, 0)
    : Number(salesData.totals?.[range] || 0)

  const salesColor = (m) => (m.expenses > 0 && m.total >= m.expenses ? COLORS.covered : COLORS.pending)
  const chartData = {
    // Debajo de cada barra: mes, ventas y lo que falta o sobra
    labels: months.map((m) => [m.label, formatCop(m.total), balanceLabel(m)].filter(Boolean)),
    // Las dos barras comparten sitio: la de gastos, ancha y detrás; la de ventas, delante
    datasets: [
      {
        label: 'Ventas',
        data: months.map((m) => m.total),
        backgroundColor: months.map(salesColor),
        grouped: false,
        order: 1,
        borderRadius: 4,
        barPercentage: 0.5,
        maxBarThickness: 32,
      },
      {
        label: 'Gastos',
        data: months.map((m) => m.expenses),
        backgroundColor: COLORS.expenses,
        grouped: false,
        order: 2,
        borderRadius: 4,
        barPercentage: 0.9,
        maxBarThickness: 56,
      },
    ],
  }
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        callbacks: {
          title: ([item]) => months[item.dataIndex].longLabel,
          label: ({ dataIndex, datasetIndex }) => {
            const { total, count, expenses: spent } = months[dataIndex]
            return datasetIndex === 0
              ? `Ventas: ${formatCop(total)} (${count})`
              : `Gastos: ${formatCop(spent)}`
          },
          footer: ([item]) => {
            const { total, expenses: spent } = months[item.dataIndex]
            return spent ? `Resultado: ${formatCop(total - spent)}` : ''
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
        <h6>Total ventas<Help label="Total ventas"
          es={view === 'chart'
            ? 'Suma en pesos los pagos completados de los seis meses visibles. La gráfica usa un número limitado de pagos recientes, así que pueden faltar ventas antiguas. Consulta el total completo por rango en Lista.'
            : 'Suma todos los pagos completados del rango antes de descontar gastos. La lista solo muestra los más recientes. En dólares se usa la conversión guardada o una tasa de respaldo.'}
          en={view === 'chart'
            ? 'Adds completed payments in COP for the six months shown. The chart uses a limited number of recent payments, so older sales may be missing. Open Lista for the full total by date range.'
            : 'Adds all completed payments for the range before expenses. Only the most recent appear in the list. USD payments use the saved conversion or a fallback rate.'} /></h6>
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

      <div className="card-body" style={view === 'chart' ? { overflow: 'hidden' } : undefined}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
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
          <div className="range-controls">
            <button type="button" className="range-btn" onClick={() => setExpensesOpen(true)}>Gastos</button>
            <Help label="Gastos"
              es="La barra gris representa los gastos registrados para cada mes. La de ventas se vuelve verde al cubrirlos. El saldo es ventas menos esos gastos. Si no hay gastos, se omite el saldo."
              en="Gray bars show recorded monthly expenses. Sales bars turn green when sales cover them. The balance is sales minus those expenses. It is hidden for months with no expenses." />
          </div>
        </div>

        {view === 'chart' ? (
          <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 130, marginTop: 8 }}>
            <Bar data={chartData} options={chartOptions} role="img" aria-label="Ventas y gastos de los últimos 6 meses" />
          </div>
        ) : (
          <>
            <div className="range-controls">
              {['1d','1w','1m','1y','all'].map(r => (
                <button key={r} className={`range-btn ${r === range ? 'active' : ''}`} onClick={() => setRange(r)}>{r}</button>
              ))}
              <Help label="Rango de ventas"
                es="1d cuenta desde la medianoche de Colombia. 1w, 1m y 1y cubren los últimos 7, 30 y 365 días. «all» incluye todo el historial. Se usa la fecha de creación del pago."
                en="1d starts at midnight in Colombia. 1w, 1m and 1y cover the last 7, 30 and 365 days. “all” covers the full history. Dates refer to payment creation." />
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

      <ExpensesModal
        open={expensesOpen}
        onClose={() => setExpensesOpen(false)}
        months={months}
        expenses={expenses}
        onChanged={loadExpenses}
      />
    </div>
  )
}
