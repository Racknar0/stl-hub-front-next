function hasRowCategories(row) {
  return Array.isArray(row?.categorias) && row.categorias.some((c) => {
    const id = Number(c?.id || 0)
    const key = String(c?.slug || c?.name || '').trim()
    return (Number.isFinite(id) && id > 0) || !!key
  })
}

function hasRowTags(row) {
  return Array.isArray(row?.tags) && row.tags.some((t) => {
    if (typeof t === 'string') return !!String(t).trim()
    const id = Number(t?.id || 0)
    const key = String(t?.slug || t?.name || t?.es || t?.nameEn || t?.en || '').trim()
    return (Number.isFinite(id) && id > 0) || !!key
  })
}

export const isEditable = (row) => row.estado === 'borrador' || row.estado === 'error'
export const isDoubt = (row) => isEditable(row) && row.codex?.state === 'review'

// Capturar exactamente las versiones del filtro. Una llegada o edición posterior no entra en el grupo.
export function reviewSelection(rows) {
  return rows.filter(r => r.estado === 'borrador' && isDoubt(r) && r.codex.version)
    .map(r => ({ id: r.id, version: r.codex.version }))
}

export async function saveReviewSelection(selection, action, save, progress) {
  if (!['keep', 'review'].includes(action)) throw Error('Invalid review action')
  const saved = new Map()
  let cursor = 0, complete = 0
  const worker = async () => {
    while (cursor < selection.length) {
      const { id, version } = selection[cursor++]
      try {
        const codex = await save(id, action, version)
        if (codex?.state === action && codex.version) saved.set(id, { codex, version })
      } catch {
        // Una decisión ajena o un fallo de red se reconcilia con la cola, sin sobrescribirla.
      }
      complete++
      if (complete % 5 === 0 || complete === selection.length) progress(complete)
    }
  }
  await Promise.all(Array.from({ length: Math.min(selection.length, 4) }, worker))
  return saved
}
export const needsPhotos = (row) => row.qrReview?.status !== 'ready' || row.qrReview.pending > 0

function missingFields(row) {
  const accountId = Number(row.cuenta)
  return {
    account: !Number.isFinite(accountId) || accountId <= 0,
    category: !hasRowCategories(row),
    tags: !hasRowTags(row),
  }
}

// Las fotos pendientes detienen el envío completo de los candidatos, igual que en /confirm.
// Las dudas y los metadatos incompletos excluyen solo a la fila afectada.
export function planBatch(rows, ids) {
  let photoCount = 0
  const ready = []
  const blockedPhotos = []
  const doubts = []
  const missing = { account: 0, category: 0, tags: 0 }
  let total = 0
  for (const row of rows) {
    if (!isEditable(row) || row.codex?.state === 'discard' || (ids && !ids.has(row.id))) continue
    total++
    if (isDoubt(row)) doubts.push(row)
    if (needsPhotos(row)) photoCount++
    const fields = missingFields(row)
    for (const key of Object.keys(fields)) if (fields[key]) missing[key]++
    if (isDoubt(row) || Object.values(fields).some(Boolean)) continue
    if (needsPhotos(row)) {
      blockedPhotos.push({ itemId: row.id, status: row.qrReview?.status || 'pending', pending: row.qrReview?.pending || 0 })
    } else {
      ready.push(row)
    }
  }
  const readyIds = new Set(ready.map(row => row.id))
  return { total, ready, readyIds, blockedPhotos, photoCount, doubts, missing }
}

export function batchAction(plan, { filtered, preparing }) {
  if (filtered) return 'back'
  if (!plan.total) return 'empty'
  if (preparing && plan.doubts.length < plan.total) return 'startAfter'
  if (plan.blockedPhotos.length) return 'photosAction'
  if (!plan.ready.length) return plan.doubts.length ? 'review' : 'missingAction'
  return plan.ready.length < plan.total ? 'startSome' : 'start'
}

// El clic captura el lote, no una copia desactualizada de sus campos. React consume
// la petición una sola vez tras renderizar el resultado de los guardados pendientes.
export function createBatchGate(onPendingChange) {
  let pending = 0
  let request = null
  return {
    async track(operation) {
      onPendingChange(++pending)
      try {
        const result = await operation
        if (request && result === false) request.failed = true
        return result
      } catch (error) {
        if (request) request.failed = true
        throw error
      } finally {
        onPendingChange(--pending)
      }
    },
    request(rows) {
      if (request) return false
      request = { ids: new Set(rows.filter(isEditable).map(row => row.id)), failed: false, taken: false }
      return true
    },
    take() {
      if (pending || !request || request.taken) return null
      request.taken = true
      return request
    },
    finish() {
      request = null
    },
  }
}
