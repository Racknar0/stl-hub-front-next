import test from 'node:test'
import assert from 'node:assert/strict'
import { batchAction, createBatchGate, planBatch, reviewSelection, saveReviewSelection } from '../src/app/(site)/dashboard/upload-batch/batchReadiness.mjs'

const draft = (id, changes = {}) => ({
  id, estado: 'borrador', cuenta: 7, categorias: [{ id: 4 }], tags: ['figura'],
  qrReview: { status: 'ready', pending: 0 }, ...changes,
})

test('Conservar todos respeta el filtro, el estado y las versiones al pulsar, sin aprobar fotos', async () => {
  const pending = { status: 'pending', pending: 1 }
  const row = (id, estado = 'borrador', state = 'review') => draft(id, {
    estado, codex: { state, version: 'v' + id }, qrReview: pending,
  })
  const visible = [row(1), row(2, 'error'), row(3, 'borrador', 'discard'), row(4, 'borrador', 'keep'), row(5)]
  const selection = reviewSelection(visible)
  visible[0].codex.version = 'changed'
  visible.push(row(6))
  assert.deepEqual(selection, [{ id: 1, version: 'v1' }, { id: 5, version: 'v5' }])
  const saved = await saveReviewSelection(selection, 'keep', async (id, action, version) => {
    if (id === 1) throw Error('Conflicto de versión')
    return { state: action, version: version + '-saved' }
  }, () => {})
  assert.deepEqual([...saved.keys()], [5])
  const plan = planBatch([{ ...visible[4], codex: saved.get(5).codex }])
  assert.equal(plan.ready.length, 0)
  assert.equal(plan.blockedPhotos.length, 1)
  assert.equal(visible[4].qrReview, pending)
})

test('un clic sobre 208 seleccionados se puede deshacer y no permite descartar como grupo', async () => {
  const rows = Array.from({ length: 208 }, (_, id) => draft(id + 1, { codex: { state: 'review', version: 'old' } }))
  let concurrent = 0, peak = 0
  const save = async (id, action, version) => {
    peak = Math.max(peak, ++concurrent)
    await Promise.resolve()
    concurrent--
    return { state: action, version: version + '-' + id }
  }
  const saved = await saveReviewSelection(reviewSelection(rows), 'keep', save, () => {})
  assert.equal(saved.size, 208)
  assert.equal(peak, 4)
  const undo = Array.from(saved, ([id, item]) => ({ id, version: item.codex.version }))
  const result = await saveReviewSelection(undo, 'review', save, () => {})
  assert.equal(result.size, 208)
  assert.equal(result.get(208).codex.version, 'old-208-208')
  await assert.rejects(saveReviewSelection(undo, 'discard', save, () => {}))
})

test('23 repartidos con fotos aprobadas y decisión de duplicados pendiente', () => {
  const rows = Array.from({ length: 23 }, (_, i) => draft(i + 1, { codex: { state: 'review' } }))
  const plan = planBatch(rows)
  assert.equal(plan.ready.length, 0)
  assert.equal(plan.doubts.length, 23)
  assert.equal(plan.photoCount, 0)
  assert.deepEqual(plan.missing, { account: 0, category: 0, tags: 0 })
  assert.equal(batchAction(plan, {}), 'review')
  assert.equal(batchAction(plan, { preparing: true }), 'review')
  assert.equal(batchAction(plan, { filtered: true }), 'back')
  rows[4].codex.state = 'keep'
  const partial = planBatch(rows)
  assert.equal(batchAction(partial, {}), 'startSome')
  assert.deepEqual([...partial.readyIds], [5])
})

test('el resumen separa metadatos incompletos, descartes y elementos ya en cola', () => {
  const plan = planBatch([draft(1, { cuenta: '' }), draft(2, { categorias: [{}] }),
    draft(3, { tags: ['  '] }), draft(4, { estado: 'procesando' }),
    draft(5, { codex: { state: 'discard' } }), draft(6, { estado: 'completado' })])
  assert.deepEqual(plan.missing, { account: 1, category: 1, tags: 1 })
  assert.equal(plan.total, 3)
  assert.equal(batchAction(plan, {}), 'missingAction')
  assert.equal(batchAction(plan, { preparing: true }), 'startAfter')
  assert.equal(batchAction(planBatch([]), {}), 'empty')
})

test('la aprobación de zonas seguras no salta fotos pendientes ni errores de escaneo', () => {
  for (const status of ['pending', 'scanning', 'review', 'error', 'ready', null]) {
    const qrReview = status && { status, pending: 1 }
    const plan = planBatch([draft(1), draft(2, { qrReview })])
    assert.deepEqual([...plan.readyIds], [1])
    assert.equal(batchAction(plan, {}), 'photosAction')
    assert.deepEqual(plan.blockedPhotos.map(p => p.itemId), [2])
    assert.equal(plan.photoCount, 1)
  }
})

test('un clic espera el reparto, la aprobación y el autoguardado sin añadir modelos nuevos', async () => {
  const changes = []
  const gate = createBatchGate(n => changes.push(n))
  const row = draft(1, { cuenta: '', qrReview: { status: 'review', pending: 1 } })
  const rows = [row, draft(2, { estado: 'procesando' })]
  const operations = []
  function waitForSave(update) {
    let finish
    const saving = gate.track(new Promise(resolve => { finish = resolve }).then(update))
    operations.push(async () => { finish(); await saving })
  }
  waitForSave(() => { row.cuenta = 12 })
  waitForSave(() => { row.qrReview = { status: 'ready', pending: 0 } })
  waitForSave(() => { row.tags = [{ slug: 'figura' }] })
  assert.equal(gate.request(rows), true)
  assert.equal(gate.request(rows), false)
  assert.equal(gate.take(), null)
  rows.push(draft(3))
  rows[1].estado = 'error'
  await operations[1]()
  await operations[2]()
  assert.equal(gate.take(), null)
  await operations[0]()
  const request = gate.take()
  const plan = planBatch(rows, request.ids)
  assert.equal(request.failed, false)
  assert.equal(batchAction(plan, {}), 'start')
  assert.deepEqual([...plan.readyIds], [1])
  assert.equal(plan.ready[0].cuenta, 12)
  assert.equal(gate.take(), null)
  assert.equal(gate.request(rows), false)
  assert.deepEqual(changes, [1, 2, 3, 2, 1, 0])
  gate.finish()
  assert.equal(gate.request(rows), true)
})

test('fallo de guardado cancela el inicio solicitado, sin reintento implícito', async () => {
  const gate = createBatchGate(() => {})
  const rows = [draft(1)]
  const saving = gate.track(Promise.reject(new Error('falló la escritura')))
  gate.request(rows)
  await assert.rejects(saving)
  assert.equal(gate.take().failed, true)
  gate.finish()
  const approval = gate.track(Promise.resolve(false))
  gate.request(rows)
  await approval
  assert.equal(gate.take().failed, true)
  gate.finish()
  assert.equal(gate.take(), null)
})

test('una decisión nueva invalida el borrador y no recupera filas retiradas', () => {
  const gate = createBatchGate(() => {})
  gate.request([draft(1), draft(2), draft(3)])
  const plan = planBatch([draft(1, { codex: { state: 'review' } }), draft(3, { estado: 'error' })], gate.take().ids)
  assert.deepEqual([...plan.readyIds], [3])
})
