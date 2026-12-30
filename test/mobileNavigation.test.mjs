import test from 'node:test'
import assert from 'node:assert/strict'
import { menuPlan, mobileCategories } from '../src/components/layout/Header/mobileNavigation.mjs'

const categories = [
  { id: 5, name: 'electrónica', nameEn: 'electronics' },
  { id: 2, name: 'anatomía' },
  { id: 4, name: 'armas_y_props', nameEn: 'Weapons & props' },
]

test('el filtro local ignora acentos, espacios y mayúsculas y conserva el valor del catálogo', () => {
  assert.deepEqual(mobileCategories(categories, false, '  ELECTRONICA '), [
    { id: 5, label: 'Electrónica', href: '/search?categories=electr%C3%B3nica' },
  ])
  assert.equal(mobileCategories(categories, false, 'armas y')[0].href, '/search?categories=armas_y_props')
  assert.deepEqual(mobileCategories(categories, false, 'xyz'), [])
  assert.deepEqual(mobileCategories(categories, false, '').map(c => c.id), [2, 4, 5])
})

test('el menú inglés conserva su ruta incluso cuando falta una traducción', () => {
  assert.equal(mobileCategories(categories, true, 'weapons')[0].href, '/en/search?categories=Weapons%20%26%20props')
  assert.equal(mobileCategories(categories, true, 'anatomia')[0].href, '/en/search?categories=anatom%C3%ADa')
})

test('Mi plan exige sesión y suscripción activa. El enlace de planes conserva solo la ficha válida', () => {
  const args = { token: 'test', profile: { subscription: { status: 'ACTIVE' } },
    accountHref: '/account', assetPath: '/asset/dragon?utm_source=red', isEn: false }
  assert.deepEqual(menuPlan(args), { href: '/account#account-subscription-title', label: 'Mi plan' })
  for (const change of [
    { token: null }, { profile: null }, { profile: { subscription: { status: 'EXPIRED' } } },
    { profile: { subscription: { status: 'ACTIVE', currentPeriodEnd: '2020-01-01' } } },
  ]) {
    assert.equal(menuPlan({ ...args, ...change }).href, '/suscripcion?returnTo=%2Fasset%2Fdragon')
  }
  assert.equal(menuPlan({ isEn: true, assetPath: '/en/asset/test' }).href, '/en/suscripcion?returnTo=%2Fen%2Fasset%2Ftest')
  assert.equal(menuPlan({ assetPath: 'https://example.invalid' }).href, '/suscripcion')
})
