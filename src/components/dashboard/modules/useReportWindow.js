'use client'

import { useEffect, useState } from 'react'
import useStore from '@/store/useStore'
import { dateWindow, periodKey, rememberPeriod, loadPeriod } from '@/helpers/reportDates.mjs'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import HttpService from '@/services/HttpService'

const hours = ['30m', '1h', '3h', '6h', '12h']
const standard = ['today', '3', '7', '30', '365', 'all']
const traffic = [...hours, 'today', '2', '3', '7', '15', '30', '365', 'all']

export default function useReportWindow(endpoint, dates, { fallback = 'today', refreshOnUpload = false, hourly = false } = {}) {
  const en = useResolvedLanguage() === 'en'
  const t = (es, english) => en ? english : es
  const userId = useStore(state => state.userId)
  const storageKey = dates && periodKey(userId, 'card', endpoint)
  const presets = hourly ? traffic : standard
  const [local, selectRange] = useState(() => {
    const saved = loadPeriod(storageKey)?.period
    return presets.includes(saved) ? saved : null
  })
  const setRange = period => {
    rememberPeriod(storageKey, { period })
    selectRange(period)
  }
  const range = local || dates?.period || fallback
  const byHour = hourly && hours.includes(range)
  const bounds = !range || byHour ? null : range === dates?.period ? dates : dateWindow(range)
  const params = bounds && new URLSearchParams({ from: bounds.from, to: bounds.to })
  const url = params ? endpoint + (endpoint.includes('?') ? '&' : '?') + params : endpoint
  const [result, setResult] = useState({})

  useEffect(() => {
    let request
    const load = async () => {
      request?.abort()
      request = new AbortController()
      const { signal } = request
      setResult({})
      try {
        const response = await new HttpService().getRaw(url, { signal })
        if (!signal.aborted) setResult({ url, data: response.data })
      } catch {
        if (!signal.aborted) setResult({ url, failed: true })
      }
    }
    load()
    if (refreshOnUpload) window.addEventListener('assets:uploaded', load)
    return () => {
      request?.abort()
      if (refreshOnUpload) window.removeEventListener('assets:uploaded', load)
    }
  }, [url, refreshOnUpload])

  // El filtro local se puede deshacer sin perder un intervalo personalizado del panel.
  const labels = {
    today: t('Hoy', 'Today'), yesterday: t('Ayer', 'Yesterday'), month: t('Este mes', 'This month'),
    all: t('Todo', 'All'), custom: t('Rango elegido', 'Selected dates'),
  }
  const extra = dates?.period && !presets.includes(dates.period) ? [dates.period] : []
  const options = [...extra, ...presets].map(id => [id, labels[id] || (hours.includes(id) ? id : id + 'd')])
  const loading = result.url !== url
  const error = !loading && result.failed ? t('No se pudo cargar este período.', 'Could not load this period.') : ''
  return {
    data: loading ? null : result.data, loading, error, bucket: bounds ? 'custom' : range,
    range, setRange, options, t, locale: en ? 'en-US' : 'es-CO',
  }
}
