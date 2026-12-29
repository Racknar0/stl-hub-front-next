'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { LinearProgress } from '@mui/material'
import TrafficCharts from '@/components/dashboard/modules/TrafficCharts/TrafficCharts'
import SiteTraffic from '@/components/dashboard/modules/SiteTraffic/SiteTraffic'
import TotalUsers from '@/components/dashboard/modules/TotalUsers/TotalUsers'
import ConexionesHoy from '@/components/dashboard/modules/ConexionesHoy/ConexionesHoy'
import TotalRegistros from '@/components/dashboard/modules/TotalRegistros/TotalRegistros'
import RecentSearchesCard from '@/components/dashboard/modules/RecentSearchesCard/RecentSearchesCard'
import RecentDownloadsCard from '@/components/dashboard/modules/RecentDownloadsCard/RecentDownloadsCard'
import TopDownloadsCard from '@/components/dashboard/modules/TopDownloadsCard/TopDownloadsCard'
import SearchInsightsCard from '@/components/dashboard/modules/SearchInsightsCard/SearchInsightsCard'
import TotalVentas from '@/components/dashboard/modules/TotalVentas/TotalVentas'

const loading = () => <LinearProgress />
const SocialMetrics = dynamic(() => import('@/components/dashboard/modules/SocialMetrics/SocialMetrics'), { loading })
const PaymentAttempts = dynamic(() => import('@/components/dashboard/modules/PaymentAttempts/PaymentAttempts'), { loading })

const charts = {
  traffic: ['traffic','user-registrations','traffic-sources','visitors-vs-sessions','top-pages'],
  downloads: ['downloads-timeseries','top-downloads'],
  searches: ['top-searches'],
  payments: ['plan-clicks'],
  social: ['short-link-clicks'],
  expenses: ['sales-revenue'],
  gifts: ['freebie-rolls'],
}

export default function Reports({ view, dates }) {
  return (
    <div className="ci-reports dashboard-page-theme dashboard-refined ci-stack">
      {view === 'traffic' && <>
        <div className="dashboard-kpi-row overview-kpis"><TotalUsers /><ConexionesHoy /><TotalRegistros dates={dates} /></div>
        <SiteTraffic dates={dates} />
      </>}
      {view === 'downloads' && <div className="ci-grid">
        <div className="overview-panel overview-feed"><RecentDownloadsCard dates={dates} /></div>
        <div className="overview-panel overview-feed"><TopDownloadsCard dates={dates} /></div>
      </div>}
      {view === 'searches' && <div className="ci-grid">
        <div className="overview-panel overview-feed"><RecentSearchesCard dates={dates} /></div>
        <div className="overview-panel overview-feed"><SearchInsightsCard dates={dates} /></div>
      </div>}
      {view === 'expenses' && <div className="overview-panel ci-expenses"><TotalVentas dates={dates} /></div>}
      {view === 'payments' && <PaymentAttempts dates={dates} />}
      <TrafficCharts dates={dates} ids={charts[view]} />
      {view === 'downloads' && <TrafficCharts dates={dates} ids={charts.gifts} />}
      {view === 'social' && <SocialMetrics dates={dates} />}
    </div>
  )
}
