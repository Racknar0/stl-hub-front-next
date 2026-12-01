export const OPEN_SUPPORT_IMAGE_SEARCH = 'stl:open-support-image-search'

export function getSearchHref(prefix, search) {
  const query = typeof search?.q === 'string' ? search.q.trim() : ''
  if (!query) return null

  const params = new URLSearchParams({ q: query, is_ai_search: search.isAi === false ? 'false' : 'true' })
  if (search.plan === 'free' || search.plan === 'premium') params.set('plan', search.plan)
  for (const key of ['categories', 'tags', 'order']) {
    const value = Array.isArray(search[key]) ? search[key].join(',') : search[key]
    if (typeof value === 'string' && value) params.set(key, value)
  }
  return `${prefix}/search?${params}`
}

export function getAssetHref(prefix, slug) {
  if (typeof slug !== 'string' || !slug || /[\\/?#]|^\.{1,2}$/.test(slug)) return null
  return `${prefix}/asset/${encodeURIComponent(slug)}`
}

export function getReportHref(prefix, category, pathname) {
  const slug = pathname?.match(/^\/(?:en\/)?asset\/([^/]+)\/?$/)?.[1]
  const params = new URLSearchParams({ category })
  if (slug) {
    try {
      params.set('assetSlug', decodeURIComponent(slug))
    } catch {
      params.set('assetSlug', slug)
    }
  }
  return `${prefix}/soporte?${params}`
}
