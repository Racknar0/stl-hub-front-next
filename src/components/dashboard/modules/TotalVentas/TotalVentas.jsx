"use client"
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import '../TopDownloadsCard/TopDownloadsCard.scss'
import HttpService from '@/services/HttpService'
import useReportWindow from '../useReportWindow'
import Help from '@/components/dashboard/DashboardHelp'
import ExpensesModal from './ExpensesModal'
import { balanceLabel, buildMonths, formatCop } from './salesMonths'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const COLORS = {
  expenses: 'rgba(148, 163, 184, 0.35)',
  pending: 'rgba(56, 189, 248, 0.85)',
  covered: 'rgba(34, 197, 94, 0.85)',
}

const formatDate = (value, locale) => {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'America/Bogota' }).format(new Date(value))
  } catch {
    return String(value || '')
  }
}

export default function TotalVentas({ dates }) {
  const [view, setView] = useState(dates ? 'list' : 'chart')
  const [open, setOpen] = useState(true)
  const { data: salesData, loading, error, range, setRange, options, t, locale } = useReportWindow(
    '/metrics/sales', dates, { fallback: 'all' }
  )
  const title = view === 'chart' ? t('Ventas de los últimos 6 meses', 'Sales over the last 6 months') : t('Ventas del período', 'Sales for this period')
  const [expenses, setExpenses] = useState([])
  const [expensesOpen, setExpensesOpen] = useState(false)

  const loadExpenses = useCallback(async () => {
    const res = await new HttpService().getData('/metrics/expenses')
    setExpenses(Array.isArray(res?.data?.expenses) ? res.data.expenses : [])
  }, [])

  useEffect(() => {
    loadExpenses().catch((e) => console.error('TotalVentas expenses error', e))
  }, [loadExpenses])

  const items = salesData?.items?.custom || []
  const months = useMemo(() => buildMonths(salesData?.items?.all || [], expenses), [salesData, expenses])
  const totalAmount = view === 'chart'
    ? months.reduce((sum, m) => sum + m.total, 0)
    : Number(salesData?.totals?.custom || 0)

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
        <h6>{title}<Help label={title}
          es={view === 'chart'
            ? 'Suma los pagos completados en pesos del mes actual y los cinco anteriores. La vista Lista muestra las ventas del período elegido.'
            : 'Suma todos los pagos completados del rango antes de descontar gastos. La lista solo muestra los más recientes. En dólares se usa la conversión guardada o una tasa de respaldo.'}
          en={view === 'chart'
            ? 'Adds completed payments in COP for this month and the previous five. Open List to see sales for the selected period.'
            : 'Adds all completed payments for the range before expenses. Only the most recent appear in the list. USD payments use the saved conversion or a fallback rate.'} /></h6>
        <div style={{display:'flex',alignItems:'center',gap:8}}>
          <div style={{textAlign:'right',marginLeft:8}}>
            <div className="summary-value">{loading ? '...' : error ? '—' : formatCop(totalAmount)}</div>
          </div>
          <button
            type="button"
            className="collapse-btn"
            aria-expanded={open}
            aria-label={open ? t('Contraer', 'Collapse') : t('Expandir', 'Expand')}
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
          <div className="range-controls" role="tablist" aria-label={t('Vista de ventas', 'Sales view')}>
            {[['chart', t('Por mes', 'By month')], ['list', t('Lista', 'List')]].map(([key, label]) => (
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
            <button type="button" className="range-btn" onClick={() => setExpensesOpen(true)}>{t('Gastos', 'Expenses')}</button>
            <Help label={t('Gastos', 'Expenses')}
              es="La barra gris representa los gastos registrados para cada mes. La de ventas se vuelve verde al cubrirlos. El saldo es ventas menos esos gastos. Si no hay gastos, se omite el saldo."
              en="Gray bars show recorded monthly expenses. Sales bars turn green when sales cover them. The balance is sales minus those expenses. It is hidden for months with no expenses." />
          </div>
        </div>

        {error && <p role="status">{error}</p>}
        {view === 'chart' ? (
          <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 130, marginTop: 8 }}>
            {loading ? t('Cargando…', 'Loading…') : !error && <Bar data={chartData} options={chartOptions} role="img"
              aria-label={t('Ventas y gastos de los últimos 6 meses', 'Sales and expenses over the last 6 months')} />}
          </div>
        ) : (
          <>
            <div className="range-controls flex-wrap">
              {options.map(([id, label]) => (
                <button key={id} type="button" className={`range-btn ${range === id ? 'active' : ''}`}
                  aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>
              ))}
              <Help label={t('Rango de ventas', 'Sales range')}
                es="La lista usa la fecha de creación del pago en Bogotá. Por mes muestra siempre los últimos seis meses, independientemente de este filtro."
                en="The list uses the payment creation date in Bogotá. By month always shows the last six months, regardless of this filter." />
            </div>

            <ul className="downloads-list" style={{marginTop:8}}>
              {items.map((it, idx) => (
                <li key={`${it.id || 'p'}-${idx}`} className="download-item d-flex justify-content-between align-items-center">
                  <div className="d-flex flex-column">
                    <div className="name">{it.method}</div>
                    <div className="meta sales-meta">
                      <span className="sale-date">{formatDate(it.createdAt || it.date, locale)}</span>
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <div className="count fw-bold">{formatCop(it.amountCop)}</div>
                  </div>
                </li>
              ))}
              {!error && !loading && items.length === 0 && (
                <li className="download-item d-flex justify-content-between align-items-center">
                  <div className="name">{t('No hay ventas en este rango', 'No sales in this period')}</div>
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
