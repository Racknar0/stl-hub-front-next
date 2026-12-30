import { plansHref } from '../../../helpers/authReturn.mjs'

const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export function mobileCategories(categories, isEn, query) {
  const search = isEn ? '/en/search' : '/search'
  const filter = normalize(query)
  return categories.flatMap(category => {
    const raw = (isEn && category.nameEn) || category.name
    if (!raw) return []
    const label = raw.replace(/[_-]/g, ' ').replace(/\s+/g, ' ').trim()
    if (!label || !normalize(label).includes(filter)) return []
    return [{
      id: category.id, label: label[0].toUpperCase() + label.slice(1),
      href: search + '?categories=' + encodeURIComponent(raw),
    }]
  }).sort((a, b) => a.label.localeCompare(b.label, isEn ? 'en' : 'es', { sensitivity: 'base' }))
}

export function menuPlan({ token, profile, isEn, accountHref, assetPath }) {
  const subscription = token && profile?.subscription
  if (subscription?.status === 'ACTIVE' &&
      (!subscription.currentPeriodEnd || Date.parse(subscription.currentPeriodEnd) > Date.now())) {
    return { href: accountHref + '#account-subscription-title', label: isEn ? 'My plan' : 'Mi plan' }
  }
  return { href: plansHref(isEn, assetPath), label: isEn ? 'View Premium plans' : 'Ver planes Premium' }
}
