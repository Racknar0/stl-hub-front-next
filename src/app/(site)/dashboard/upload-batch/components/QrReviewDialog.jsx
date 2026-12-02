'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material'

export default function QrReviewDialog({ row, http, makeUploadsUrl, onClose, onReviewChange, pendingOnly = false }) {
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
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

  const decide = async (image, finding, decision) => {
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
      })
      if (!response?.data?.success || !response.data.review) {
        throw new Error(response?.data?.message || 'No se pudo guardar la decisión')
      }
      setReview(response.data.review)
      onReviewChange(row.id, response.data.review)
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Error al guardar la decisión')
    } finally {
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
      const response = await http.postData(`/batch-imports/items/${row.id}/qr/retry`, {})
      if (!response?.data?.success) {
        throw new Error(response?.data?.message || 'No se pudo reiniciar el análisis')
      }
      pendingWrite.current = false
      await load()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Error al reiniciar el análisis')
    } finally {
      pendingWrite.current = false
      setSaving(false)
    }
  }

  const reviewImages = Array.isArray(review?.images) ? review.images : []
  const images = pendingOnly && review?.status !== 'review' ? [] : reviewImages
    .map((image) => pendingOnly ? {
      ...image,
      findings: image.findings?.filter((finding) => finding.decision == null),
    } : image)
    .filter((image) => image.findings?.length)
  return (
    <Dialog open onClose={saving ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>Revisión de QR · {row.nombre}</DialogTitle>
      <DialogContent dividers>
        {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>Cargando revisión…</Typography></Stack>}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error} <Button size="small" onClick={() => load()}>Reintentar</Button></Alert>}
        {review?.status === 'error' && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {review.error || 'El análisis de QR no pudo completarse.'}
            <Button size="small" disabled={saving} onClick={retryAnalysis}>Reintentar análisis</Button>
          </Alert>
        )}
        {review && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            <Chip label={`Estado: ${({ pending: 'pendiente', scanning: 'analizando', ready: 'listo', review: 'requiere revisión', error: 'error' })[review.status] || review.status}`} />
            <Chip label={`Por revisar: ${review.pending || 0}`} color={review.pending ? 'warning' : 'default'} />
            <Chip label={`Para desenfocar al publicar: ${review.corrected || 0}`} />
          </Stack>
        )}
        {review && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>La imagen muestra el estado actual. Las zonas aprobadas se desenfocarán al publicar.</Typography>}
        {review && images.length === 0 && <Typography color="text.secondary">No hay imágenes con detecciones para mostrar.</Typography>}
        <Stack spacing={3}>
          {images.map((image) => (
            <Box key={image.path} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
              <Typography variant="body2" sx={{ mb: 1, overflowWrap: 'anywhere' }}>{image.path}</Typography>
              <Box sx={{ position: 'relative', display: 'table', maxWidth: '100%', mx: 'auto' }}>
                <Box component="img" loading="lazy" src={makeUploadsUrl(image.path)} alt="Imagen del modelo" sx={{ display: 'block', width: 'auto', maxWidth: '100%', maxHeight: 600 }} />
                {image.width > 0 && image.height > 0 && image.findings?.map((finding) => finding.box && (
                  <Box key={finding.id} aria-hidden sx={{
                    position: 'absolute',
                    left: `${100 * finding.box.left / image.width}%`,
                    top: `${100 * finding.box.top / image.height}%`,
                    width: `${100 * finding.box.width / image.width}%`,
                    height: `${100 * finding.box.height / image.height}%`,
                    border: '3px solid', borderColor: finding.decision === 'discard' ? 'grey.500' : 'warning.main',
                    pointerEvents: 'none',
                  }} />
                ))}
              </Box>
              <Stack spacing={1} sx={{ mt: 2 }}>
                {(image.findings || []).map((finding, index) => (
                  <Stack key={finding.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                    <Typography sx={{ flex: 1 }}>
                      {finding.kind === 'decoded' ? 'QR leído' : 'Posible QR'} #{index + 1}
                      {finding.kind === 'decoded' ? ' · Se desenfocará automáticamente al publicar' : finding.decision === 'blur' ? ' · Se desenfocará al publicar' : finding.decision === 'discard' ? ' · Descartado' : ' · Por revisar'}
                    </Typography>
                    {finding.kind !== 'decoded' && (
                      <>
                        <Button size="small" variant={finding.decision === 'blur' ? 'contained' : 'outlined'} disabled={saving || finding.decision === 'blur'} onClick={() => decide(image, finding, 'blur')}>Desenfocar al publicar</Button>
                        <Button size="small" variant={finding.decision === 'discard' ? 'contained' : 'outlined'} disabled={saving || finding.decision === 'discard'} onClick={() => decide(image, finding, 'discard')}>Descartar detección</Button>
                      </>
                    )}
                  </Stack>
                ))}
              </Stack>
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose} disabled={saving}>Cerrar</Button></DialogActions>
    </Dialog>
  )
}
