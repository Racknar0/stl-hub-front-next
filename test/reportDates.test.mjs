import test from 'node:test'
import assert from 'node:assert/strict'
import { tabDates, chartDates, periodKey, loadPeriod, rememberPeriod, FIRST_REPORT_DATE, bogotaToday, dateWindow, readDates, reportHref, reportPeriods, validDates } from '../src/helpers/reportDates.mjs'

const now = new Date('2027-01-01T04:59:59.999Z')
const midnight = new Date('2027-01-01T05:00:00Z')

test('Bogotá cambia de día a las 05 UTC, incluso al cerrar el año', () => {
  assert.equal(bogotaToday(now), '2026-12-31')
  assert.equal(bogotaToday(midnight), '2027-01-01')
  assert.deepEqual(dateWindow('today', now), { period: 'today', from: '2026-12-31', to: '2026-12-31' })
  assert.deepEqual(dateWindow('yesterday', midnight), { period: 'yesterday', from: '2026-12-31', to: '2026-12-31' })
  assert.deepEqual(dateWindow('3', midnight), { period: '3', from: '2026-12-30', to: '2027-01-01' })
  assert.equal(dateWindow('month', midnight).from, '2027-01-01')
  assert.equal(dateWindow('all', now).from, FIRST_REPORT_DATE)
})

test('los atajos incluyen el día final una sola vez', () => {
  for (const n of [2,3,7,15,30,90,365]) {
    const {from, to} = dateWindow(String(n), now)
    assert.equal((Date.parse(to) - Date.parse(from)) / 86400000 + 1, n)
  }
})

test('fechas completas, reales y sin invertir ni salir del histórico', () => {
  assert.equal(validDates('2028-02-29', '2028-02-29', '2028-03-01'), true)
  for (const from of ['2026-02-29', '2026-11-31', '2026-2-01', '2025-08-31', '2027-01-01', null]) {
    assert.equal(validDates(from, '2026-12-31', '2026-12-31'), false)
  }
  assert.equal(readDates(new URLSearchParams('period=custom&from=2026-11-30'), now), null)
  assert.equal(readDates(new URLSearchParams('period=custom&from=2026-11-30&to=2027-01-01'), now), null)
  assert.equal(readDates(new URLSearchParams('period=oops'), now).period, '30')
})

test('el rango se conserva entre informes y las fechas se quitan al volver a un atajo', () => {
  for (const [period] of reportPeriods) {
    const dates = period === 'custom' ? {period,from:'2026-12-02',to:'2026-12-23'} : dateWindow(period, now)
    const url = new URL(reportHref('reels','social', dates), 'https://example.test')
    assert.equal(url.searchParams.get('tab'), 'reels')
    assert.equal(url.searchParams.get('view'), 'social')
    assert.equal(url.searchParams.has('from'), period === 'custom')
    assert.equal(url.searchParams.has('to'), period === 'custom')
    assert.deepEqual(readDates(url.searchParams, now), dates)
  }
})

test('las pestañas y gráficas de inteligencia comercial tienen intervalos independientes', () => {
  const blank = new URLSearchParams()
  assert.equal(tabDates('overview', blank, null, now).period, '15')
  for (const tab of ['traffic', 'funnel', 'models']) assert.equal(tabDates(tab, blank, null, now).period, 'today')
  assert.equal(tabDates('profit', blank, null, now).period, '30')
  const today = dateWindow('today', now)
  for (const id of ['traffic', 'user-registrations', 'visitors-vs-sessions', 'downloads-timeseries', 'top-downloads']) {
    assert.deepEqual(chartDates(id, today, null, now), dateWindow('15', now))
  }
  for (const id of ['top-pages', 'traffic-sources']) {
    assert.deepEqual(chartDates(id, dateWindow('15', now), null, now), today)
  }
  assert.deepEqual(chartDates('freebie-rolls', today, null, now), { period: '30', from: '2026-12-03', to: '2027-01-01' })
})

test('recuerda preferencias por usuario y control, respeta enlaces y recalcula días relativos', t => {
  const data = new Map()
  const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) }
  globalThis.window = { localStorage: storage }
  t.after(() => { delete globalThis.window })
  const key = periodKey(1, 'tab', 'traffic')
  rememberPeriod(key, dateWindow('7', now))
  assert.equal(loadPeriod(periodKey(1, 'chart', 'traffic')), null)
  assert.equal(loadPeriod(periodKey(2, 'tab', 'traffic')), null)
  assert.deepEqual(loadPeriod(key), { period: '7' })
  assert.deepEqual(tabDates('traffic', new URLSearchParams(), loadPeriod(key), midnight), dateWindow('7', midnight))
  assert.equal(tabDates('traffic', new URLSearchParams('period=today'), loadPeriod(key), now).period, 'today')
  const custom = { period: 'custom', from: '2026-12-01', to: '2026-12-24' }
  rememberPeriod(key, custom)
  assert.deepEqual(chartDates('traffic', dateWindow('today', now), loadPeriod(key), midnight), custom)
  assert.equal(chartDates('traffic', dateWindow('today', now), { ...custom, from: 'invalid' }, now).period, '15')
  data.set(key, 'broken')
  assert.equal(loadPeriod(key), null)
  delete globalThis.window
  assert.doesNotThrow(() => rememberPeriod(key, custom))
  assert.equal(loadPeriod(key), null)
})
