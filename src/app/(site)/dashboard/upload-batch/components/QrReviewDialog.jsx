'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, Stack, TextField, Typography,
} from '@mui/material'
import QrReviewImage from './QrReviewImage'

function canSaveBox(box, image) {
  return box.width > 0 && box.height > 0 && box.left >= 0 && box.top >= 0 &&
    box.left + box.width <= image.width && box.top + box.height <= image.height
}

export default function QrReviewDialog({ row, http, makeUploadsUrl, onClose, onReviewChange, onExcludeImage, text, pendingOnly = false }) {
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const requestId = useRef(0)
  const pendingWrite = useRef(false)

  const load = useCallback(async ({ silent = false } = {}) => {
    const sequence = ++requestId.current
    if (!silent) setLoading(true)
    try {
      const response = await http.getData(`/batch-imports/items/${row.id}/qr`)
      if (!response?.data?.success || !response.data.review) {
        throw new Error(response?.data?.message || 'No se pudo cargar la revisión')
      }
      if (sequence !== requestId.current || pendingWrite.current) return
      setReview(response.data.review)
      setError('')
      onReviewChange(row.id, response.data.review)
    } catch (err) {
      if (sequence === requestId.current) {
        setError(err.response?.data?.message || err.message || 'Error al cargar la revisión')
      }
    } finally {
      if (sequence === requestId.current) setLoading(false)
    }
  }, [http, row.id, onReviewChange])

  useEffect(() => {
    load()
    return () => { requestId.current += 1 }
  }, [load])

  useEffect(() => {
    if (!['pending', 'scanning'].includes(review?.status)) return undefined
    const timer = setInterval(() => {
      if (!pendingWrite.current) load({ silent: true })
    }, 5000)
    return () => clearInterval(timer)
  }, [load, review?.status])

  const decide = async (image, finding, decision, box) => {
    if (pendingWrite.current) return
    pendingWrite.current = true
    requestId.current += 1
    setLoading(false)
    setSaving(true)
    setError('')
    try {
      const response = await http.postData(`/batch-imports/items/${row.id}/qr`, {
        path: image.path,
        findingId: finding.id,
        decision,
        ...(box ? { box } : {}),
      })
      if (!response?.data?.success || !response.data.review) {
        throw new Error(response?.data?.message || 'No se pudo guardar la decisión')
      }
      setReview(response.data.review)
      onReviewChange(row.id, response.data.review)
      setEditing(null)
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Error al guardar la decisión')
    } finally {
      pendingWrite.current = false
      setSaving(false)
    }
  }

  const removePhoto = async () => {
    if (pendingWrite.current || !removing) return
    pendingWrite.current = true
    requestId.current += 1
    setLoading(false)
    setSaving(true)
    setError('')
    try {
      const updated = await onExcludeImage(row.id, removing)
      setReview(updated)
      setEditing(null)
    } catch (err) {
      setError(err.response?.data?.message || err.message || text.removeError)
    } finally {
      setRemoving(null)
      pendingWrite.current = false
      setSaving(false)
    }
  }

  const retryAnalysis = async () => {
    if (pendingWrite.current) return
    pendingWrite.current = true
    requestId.current += 1
    setLoading(false)
    setSaving(true)
    setError('')
    try {
      const response = await http.postData(`/batch-imports/items/${row.id}/qr/retry`, { force: true })
      if (!response?.data?.success || !response.data.review) {
        throw new Error(response?.data?.message || text.rescanError)
      }
      setEditing(null)
      setReview(response.data.review)
      onReviewChange(row.id, response.data.review)
    } catch (err) {
      setError(err.response?.data?.message || err.message || text.rescanError)
    } finally {
      pendingWrite.current = false
      setSaving(false)
    }
  }

  const analysisInProgress = ['pending', 'scanning'].includes(review?.status)
  const editableReview = ['ready', 'review'].includes(review?.status)
  const reviewImages = Array.isArray(review?.images) ? review.images : []
  const images = pendingOnly && review?.status !== 'review' ? [] : reviewImages
    .map((image) => pendingOnly ? {
      ...image,
      findings: image.findings?.filter((finding) => finding.decision == null),
    } : image)
    .filter((image) => image.findings?.length)
  return (
    <Dialog open onClose={saving ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>{text.label} · {row.nombre}</DialogTitle>
      <DialogContent dividers>
        {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>Cargando revisión…</Typography></Stack>}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error} <Button size="small" onClick={() => load()}>Reintentar</Button></Alert>}
        {review?.status === 'error' && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {review.error || 'El análisis de QR no pudo completarse.'}

          </Alert>
        )}
        {review && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Chip label={`Estado: ${({ pending: 'pendiente', scanning: 'analizando', ready: 'listo', review: 'requiere revisión', error: 'error' })[review.status] || review.status}`} />
            <Chip label={`Por revisar: ${review.pending || 0}`} color={review.pending ? 'warning' : 'default'} />
            <Chip label={`Para desenfocar al publicar: ${review.corrected || 0}`} />
            {editableReview && !review.textScanned && <Chip label={text.textUnscanned} />}
          </Stack>
        )}
        {review && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>La imagen muestra el estado actual. Las zonas aprobadas se desenfocarán al publicar.</Typography>}
        {analysisInProgress && <Alert severity="info">{text.scanningPhotos}</Alert>}
        {editableReview && images.length === 0 && <Typography color="text.secondary">No hay imágenes con detecciones para mostrar.</Typography>}
        <Stack spacing={3}>
          {images.map((image) => (
            <Box key={image.path} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={1} sx={{ mb: 1 }}>
                <Typography variant="body2" sx={{ flex: 1, overflowWrap: 'anywhere' }}>{image.path}</Typography>
                <Button size="small" color="error" disabled={saving} onClick={() => setRemoving(image.path)}>
                  {text.removePhoto}
                </Button>
              </Stack>
              <QrReviewImage
                image={image}
                src={makeUploadsUrl(image.path)}
                editing={editing?.path === image.path ? editing : null}
                onDraw={(box) => setEditing(current => current?.path === image.path ? { ...current, box } : current)}
              />
              <Stack spacing={1} sx={{ mt: 2 }}>
                {(image.findings || []).map((finding, index) => (
                  <Stack key={finding.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                    <Typography sx={{ flex: 1 }}>
                      {finding.kind === 'text'
                        ? (finding.textType === 'telegramLink' ? text.telegramLink : text.detectedText) + ' · ' + finding.text
                        : (finding.kind === 'decoded' ? 'QR leído' : 'Posible QR') + ' #' + (index + 1)}
                      {finding.kind === 'decoded' ? ' · Se desenfocará automáticamente al publicar' : finding.decision === 'blur' ? ' · Se desenfocará al publicar' : finding.decision === 'discard' ? ' · Descartado' : ' · Por revisar'}
                    </Typography>
                    <Button size="small" disabled={saving || !editableReview}
                      onClick={() => setEditing({ path: image.path, findingId: finding.id, box: { ...finding.box } })}>
                      {text.adjustBox}
                    </Button>
                    {finding.kind !== 'decoded' && (
                      <>
                        <Button size="small" variant={finding.decision === 'blur' ? 'contained' : 'outlined'} disabled={saving || !editableReview || finding.decision === 'blur'} onClick={() => decide(image, finding, 'blur')}>Desenfocar al publicar</Button>
                        <Button size="small" variant={finding.decision === 'discard' ? 'contained' : 'outlined'} disabled={saving || !editableReview || finding.decision === 'discard'} onClick={() => decide(image, finding, 'discard')}>Descartar detección</Button>
                      </>
                    )}
                  </Stack>
                ))}
              </Stack>
              {editing?.path === image.path && (
                <Stack spacing={1} sx={{ mt: 2 }}>
                  <Typography variant="body2">{text.drawZone}</Typography>
                  <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                    {['left', 'top', 'width', 'height'].map(key => (
                      <TextField key={key} size="small" type="number" label={text[key]}
                        slotProps={{ htmlInput: { min: key === 'left' || key === 'top' ? 0 : 1, step: 1 } }}
                        disabled={saving}
                        value={editing.box[key]}
                        onChange={event => {
                          const value = Math.max(0, Math.trunc(Number(event.target.value) || 0))
                          setEditing(current => ({ ...current, box: { ...current.box, [key]: value } }))
                        }}
                        sx={{ width: 110 }}
                      />
                    ))}
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <Button variant="contained" disabled={saving || !canSaveBox(editing.box, image)}
                      onClick={() => decide(image, { id: editing.findingId }, 'blur', editing.box)}>
                      {text.saveZone}
                    </Button>
                    <Button disabled={saving} onClick={() => setEditing(null)}>{text.cancel}</Button>
                  </Stack>
                </Stack>
              )}
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between' }}>
        <Button onClick={retryAnalysis} disabled={saving || loading || analysisInProgress}>{text.rescanPhotos}</Button>
        <Button onClick={onClose} disabled={saving}>Cerrar</Button>
      </DialogActions>
      <Dialog open={Boolean(removing)} onClose={saving ? undefined : () => setRemoving(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{text.removePhoto}</DialogTitle>
        <DialogContent><DialogContentText>{text.removeDescription}</DialogContentText></DialogContent>
        <DialogActions>
          <Button autoFocus disabled={saving} onClick={() => setRemoving(null)}>{text.cancel}</Button>
          <Button color="error" disabled={saving} onClick={removePhoto}>{text.removePhoto}</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  )
}
