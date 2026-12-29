'use client'
import React, { useState } from 'react'
import { Alert, Box, Button, Dialog, DialogContent, Stack, Typography } from '@mui/material'

// Solo historial y recuperación. La revisión se hace en la tabla del lote.
export default function CodexReview({ trash, history, url, onSave, onClose }) {
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const restore = async row => {
    setBusy(row.id)
    setError('')
    try {
      await onSave(row, 'review')
    } catch (e) {
      setError(e.response?.data?.message || 'No se pudo restaurar el borrador')
    } finally {
      setBusy(null)
    }
  }
  return (
    <Dialog open fullWidth maxWidth="md" onClose={busy ? undefined : onClose}
      PaperProps={{ sx: { bgcolor: '#091224', color: '#eef6ff', backgroundImage: 'none' } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1 }}>
        <Typography variant="h6">Papelera · {trash.length}</Typography>
        <Button disabled={!!busy} onClick={onClose}>Cerrar</Button>
      </Stack>
      <DialogContent dividers>
        {error && <Alert severity="error">{error}</Alert>}
        {trash.map(row => <Stack key={row.id} direction="row" spacing={2} alignItems="center" sx={{ mb: 1 }}>
          {row.imagenes?.[0] && <Box component="img" loading="lazy" alt="" src={url(row.imagenes[0])} sx={{ width: 56, height: 56, objectFit: 'contain' }} />}
          <Typography sx={{ flex: 1 }}>{row.nombre}</Typography>
          <Button disabled={!!busy} onClick={() => restore(row)}>{busy === row.id ? 'Guardando…' : 'Volver a dudosos'}</Button>
        </Stack>)}
        {!!history.length && <details>
          <summary>Descartes anteriores · {history.length} · Recuperables desde el VPS</summary>
          {history.map(h => <Typography key={h.id} variant="body2" sx={{ py: 1 }}>
            #{h.id} · {h.title} · {h.folder} · Coincidencia #{h.candidateId}
          </Typography>)}
        </details>}
      </DialogContent>
    </Dialog>
  )
}
