'use client'
import React, { useState } from 'react'
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, Stack, Typography } from '@mui/material'

const labels = { review: 'Dudosos', clear: 'Sin duplicado', keep: 'Conservados por mí', discard: 'Papelera' }
const weight = value => value > 0 ? (value >= 1024 ? (value / 1024).toFixed(2) + ' GB' : Math.round(value) + ' MB') : 'Peso sin registrar'

function Gallery({ label, title, images = [], size, url }) {
  const [index, setIndex] = useState(0)
  const src = images[index] || images[0]
  return (
    <Box sx={{ minWidth: 0, flex: 1, p: 1.5, bgcolor: '#101b30', borderRadius: 2 }}>
      <Stack direction="row" justifyContent="space-between" sx={{ color: '#8ddafa', fontSize: 13 }}>
        <strong>{label}</strong><span>{weight(size)}</span>
      </Stack>
      <Typography sx={{ my: 1, fontWeight: 700, overflowWrap: 'anywhere' }}>{title}</Typography>
      {src ? (
        <a href={url(src)} target="_blank" rel="noreferrer">
          <Box component="img" src={url(src)} alt={title} sx={{ width: '100%', height: '38vh', objectFit: 'contain', bgcolor: '#080e1b', cursor: 'zoom-in' }} />
        </a>
      ) : <Alert severity="info">Sin imagen disponible</Alert>}
      <Stack direction="row" spacing={1} sx={{ mt: 1, overflowX: 'auto' }}>
        {images.length > 1 && images.map((f, i) => (
          <Box component="button" key={i} onClick={() => setIndex(i)} aria-label={'Ver foto ' + (i + 1)}
            sx={{ p: 0, bgcolor: '#080e1b', cursor: 'pointer', border: i === index ? '2px solid #39d4fa' : '2px solid transparent' }}>
            <Box component="img" loading="lazy" src={url(f)} alt="" sx={{ display: 'block', width: 54, height: 54, objectFit: 'contain' }} />
          </Box>
        ))}
      </Stack>
    </Box>
  )
}

export default function CodexReview({ initialId, rows, trash, history, url, onSave, onClose }) {
  const [filter, setFilter] = useState('review')
  const [cursor, setCursor] = useState(() => Math.max(0, rows.filter(r => r.estado === 'borrador' && r.codex?.state === 'review').findIndex(r => r.id === initialId)))
  const [undo, setUndo] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const groups = { review: [], clear: [], keep: [], discard: trash }
  rows.forEach(r => { if (r.estado === 'borrador' && r.codex) groups[r.codex.state]?.push(r) })
  const list = groups[filter]
  const index = cursor < list.length ? cursor : 0
  const current = list[index]
  const info = current?.codex
  const similar = current?.similarResults?.find(s => s.id === info.candidateId)
  const move = delta => { if (list.length) setCursor((index + delta + list.length) % list.length) }
  const save = async (action, row = current, reverting = false) => {
    if (!row || busy) return
    setBusy(true)
    setError('')
    try {
      const updated = await onSave(row, action)
      setUndo(reverting ? null : { row: updated, action: row.codex.state })
      setCursor(reverting || index >= list.length - 1 ? 0 : index)
      if (reverting) setFilter(action)
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'No se pudo guardar')
    } finally {
      setBusy(false)
      setConfirm(false)
    }
  }
  const keys = e => {
    e.stopPropagation()
    if (busy || e.repeat || confirm) return
    if (e.ctrlKey && e.key.toLowerCase() === 'z' && undo) {
      e.preventDefault()
      void save(undo.action, undo.row, true)
    } else if (e.key === 'ArrowRight') move(1)
    else if (e.key === 'ArrowLeft') move(-1)
    else if (current && filter !== 'discard' && e.key.toLowerCase() === 'x') setConfirm(true)
    else if (current && filter !== 'keep' && e.code === 'Space') {
      e.preventDefault()
      void save('keep')
    }
  }
  return (
    <Dialog open fullWidth maxWidth="lg" onClose={busy ? undefined : onClose} onKeyDown={keys}
      PaperProps={{ 'data-qr-control': true, sx: { bgcolor: '#091224', color: '#eef6ff', backgroundImage: 'none' } }}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mr: 1 }}>Revisión de Codex</Typography>
        {Object.entries(labels).map(([key, title]) => (
          <Chip key={key} disabled={busy || confirm} label={title + ' · ' + (groups[key].length + (key === 'discard' ? history.length : 0))}
            color={key === 'review' ? 'warning' : 'info'} variant={filter === key ? 'filled' : 'outlined'}
            onClick={() => { setCursor(0); setFilter(key) }} />
        ))}
        <Button disabled={busy} sx={{ ml: 'auto', color: '#bbeaff' }} onClick={onClose}>Cerrar</Button>
      </Stack>
      <DialogContent dividers>
        {error && <Alert severity="error">{error}</Alert>}
        {current ? <>
          <Typography sx={{ mb: 1, color: '#ffd479' }}>{index + 1} de {list.length} · {info.reason}</Typography>
          <Typography variant="body2" sx={{ mb: 2, color: '#adbed9', overflowWrap: 'anywhere' }}>Carpeta · {info.folder} · Borrador #{current.id}</Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} gap={2} key={current.id}>
            <Gallery label="Borrador" title={current.nombre} images={current.imagenes} size={current.pesoMB} url={url} />
            <Gallery label={'Candidato del catálogo #' + info.candidateId} title={similar?.title || info.candidateTitle || 'Sin candidato'}
              images={similar?.images} size={info.candidateMB} url={url} />
          </Stack>
        </> : filter !== 'discard' && <Typography>No quedan borradores en este filtro.</Typography>}
        {filter === 'discard' && history.length > 0 && <>
          <Typography sx={{ mt: 2 }}>Descartados anteriormente · {history.length}</Typography>
          <Typography variant="body2" sx={{ color: '#adbed9', mb: 1 }}>Estos borradores ya se eliminaron del lote. Sus carpetas se recuperan desde el VPS.</Typography>
          {history.map(h => <Box key={h.id} sx={{ py: 1, borderTop: '1px solid #253553' }}>
            <strong>#{h.id} · {h.title}</strong> · {h.folder}
            <Typography variant="body2" sx={{ color: '#adbed9' }}>Coincidencia #{h.candidateId} · {h.candidateTitle}</Typography>
          </Box>)}
        </>}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, p: 1.5 }}>
        {confirm ? <>
          <Typography>¿Enviar el borrador a la papelera? La ficha publicada quedará intacta.</Typography>
          <Button disabled={busy} onClick={() => setConfirm(false)}>Cancelar</Button>
          <Button disabled={busy} variant="contained" color="error" onClick={() => save('discard')}>Confirmar descarte</Button>
        </> : <>
          {undo && <Button disabled={busy} color="info" onClick={() => save(undo.action, undo.row, true)}>Deshacer · Ctrl+Z</Button>}
          <Typography sx={{ mr: 'auto', color: '#adbed9', fontSize: 13 }}>{busy ? 'Guardando…' : 'Dudosos y papelera quedan fuera de la subida.'}</Typography>
          {current && <>
            <Button disabled={busy} color="inherit" onClick={() => move(-1)}>←</Button>
            <Button disabled={busy} color="inherit" onClick={() => move(1)}>Saltar →</Button>
            {filter !== 'discard' && <Button disabled={busy} color="error" onClick={() => setConfirm(true)}>Descartar · X</Button>}
            {filter !== 'keep' && <Button disabled={busy} variant="contained" color="success" onClick={() => save('keep')}>
              {filter === 'discard' ? 'Restaurar' : 'Conservar'} · Espacio
            </Button>}
          </>}
        </>}
      </DialogActions>
    </Dialog>
  )
}
