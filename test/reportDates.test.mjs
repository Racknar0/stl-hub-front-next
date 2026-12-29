import test from 'node:test'
import assert from 'node:assert/strict'
import { FIRST_REPORT_DATE, bogotaToday, dateWindow, readDates, reportHref, reportPeriods, validDates } from '../src/helpers/reportDates.mjs'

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
