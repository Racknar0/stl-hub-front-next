'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, Stack, TextField, Typography,
} from '@mui/material'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import QrReviewImage from './QrReviewImage'
import { groupPhotoFindings, normalizeQrHandle } from './qrReviewGroups'

function canSaveBox(box, image) {
  return box.width > 0 && box.height > 0 && box.left >= 0 && box.top >= 0 &&
    box.left + box.width <= image.width && box.top + box.height <= image.height
}

function Shortcut({ children }) {
  return (
    <Box component="kbd" aria-hidden="true" sx={{
      ml: 0.75, px: 0.5, borderRadius: 0.5, border: '1px solid currentColor',
      fontSize: 10, fontFamily: 'inherit', lineHeight: 1.4, opacity: 0.8,
    }}>{children}</Box>
  )
}

function zoneLabel(zone, text) {
  const texts = zone.members.filter((finding) => finding.kind === 'text')
  if (texts.length) {
    const label = zone.kind !== 'text' ? text.quickQrAndText
      : zone.textType === 'telegramLink' ? text.telegramLink : text.detectedText
    return label + ' · ' + texts.map((finding) => finding.text).join(' · ')
  }
  return zone.kind === 'decoded' ? text.quickQr : text.quickPossibleQr
}

export default function QrReviewDialog({
  row, http, makeUploadsUrl, onClose, onReviewChange, onExcludeImage, text,
  pendingOnly = false, pendingHandles, onApproveHandle, remainingModels,
}) {
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [details, setDetails] = useState(false)
  const [photoPath, setPhotoPath] = useState(null)
  const [zoneId, setZoneId] = useState(null)
  const requestId = useRef(0)
  const pendingWrite = useRef(false)
  const reviewUrl = `/batch-imports/items/${row.id}/qr`

  const load = useCallback(async ({ silent = false } = {}) => {
    const sequence = ++requestId.current
    if (!silent) setLoading(true)
    try {
      const { data } = await http.getData(reviewUrl)
      if (!data?.success || !data.review) throw new Error(data?.message || text.quickActionError)
      if (sequence !== requestId.current || pendingWrite.current) return
      setReview(data.review)
      setError('')
      onReviewChange(row.id, data.review)
    } catch (err) {
      if (sequence === requestId.current) setError(err.response?.data?.message || err.message || text.quickActionError)
    } finally {
      if (sequence === requestId.current) setLoading(false)
    }
  }, [http, reviewUrl, row.id, onReviewChange, text.quickActionError])

  useEffect(() => {
    load()
    return () => { requestId.current += 1 }
  }, [load])

  const analysisInProgress = ['pending', 'scanning'].includes(review?.status)
  useEffect(() => {
    if (!analysisInProgress) return undefined
    const timer = setInterval(() => { if (!pendingWrite.current) load({ silent: true }) }, 5000)
    return () => clearInterval(timer)
  }, [load, analysisInProgress])

  const changeReview = async (request, nextPath, fallback = text.quickActionError) => {
    if (pendingWrite.current) return
    pendingWrite.current = true
    const sequence = ++requestId.current
    setLoading(false)
    setSaving(true)
    setError('')
    try {
      const updated = await request()
      if (sequence !== requestId.current) return
      setReview(updated)
      onReviewChange(row.id, updated)
      setEditing(null)
      if (nextPath !== undefined) setPhotoPath(nextPath)
    } catch (err) {
      if (sequence === requestId.current) setError(err.response?.data?.message || err.message || fallback)
    } finally {
      pendingWrite.current = false
      if (sequence === requestId.current) setSaving(false)
    }
  }

  const readReview = async (response, fallback) => {
    const { data } = await response
    if (!data?.success || !data.review) throw new Error(data?.message || fallback)
    return data.review
  }

  const decide = (body, nextPath) => changeReview(
    () => readReview(http.postData(reviewUrl, body), text.quickActionError), nextPath,
  )

  const allImages = review?.images || []
  const photosWithFindings = allImages.filter((photo) => photo.findings.length > 0)
  const pendingPhotos = allImages.filter((photo) => photo.findings.some((finding) => finding.decision == null))
  const editable = ['ready', 'review'].includes(review?.status)
  const visiblePhotos = details || (!pendingOnly && !pendingPhotos.length) ? photosWithFindings : pendingPhotos
  const image = visiblePhotos.find((photo) => photo.path === photoPath) || visiblePhotos[0]
  const photoIndex = visiblePhotos.indexOf(image)
  const quickMode = !details && pendingPhotos.length > 0
  const pending = image?.findings.filter((finding) => finding.decision == null) || []
  const zones = !image ? [] : details
    ? image.findings.map((finding) => ({ ...finding, members: [finding] }))
    : groupPhotoFindings(image.findings)
  const selected = zones.find((zone) => zone.id === zoneId) || zones.find((zone) => zone.decision == null) || zones[0]
  const busy = loading || saving || !editable
  const repeated = [...new Set(pending.map((finding) => finding.kind === 'text' && normalizeQrHandle(finding.text)).filter(Boolean))]
    .filter((handle) => pendingHandles?.get(handle)?.count > 1)

  const focusPhoto = (path) => {
    setPhotoPath(path)
    setZoneId(null)
    setEditing(null)
  }

  const advancePhoto = (decision) => {
    if (busy || !pending.length || editing) return
    const next = visiblePhotos[photoIndex + 1]?.path ?? null
    decide({ path: image.path, findingIds: pending.map((finding) => finding.id), decision }, next)
  }

  const startEditing = () => {
    if (busy || !selected || selected.decision === 'discard' && !details) return
    setEditing({ path: image.path, findingId: selected.id, members: selected.members, box: { ...selected.box } })
  }

  const onKeyDown = (event) => {
    if (!quickMode || busy || editing || removing || event.defaultPrevented || event.repeat ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return
    const key = event.key.toLowerCase()
    if (!['d', 'x', 'a'].includes(key)) return
    event.preventDefault()
    event.stopPropagation()
    if (key === 'a') startEditing()
    else advancePhoto(key === 'd' ? 'blur' : 'discard')
  }

  const approveModel = () => decide({
    findingIds: pendingPhotos.flatMap((photo) => photo.findings.filter((finding) => finding.decision == null).map((finding) => finding.id)),
    decision: 'blur',
  })

  const saveZone = () => {
    const { members, box } = editing
    decide({
      path: image.path, decision: 'blur', box,
      ...(members.length === 1 ? { findingId: members[0].id } : { findingIds: members.map((finding) => finding.id) }),
    })
  }

  const approveHandle = (handle) => changeReview(async () => {
    await onApproveHandle(handle)
    return readReview(http.getData(reviewUrl), text.quickActionError)
  })

  const removePhoto = () => changeReview(async () => {
    try {
      return await onExcludeImage(row.id, removing)
    } finally {
      setRemoving(null)
    }
  }, undefined, text.removeError)

  const retryAnalysis = () => changeReview(
    () => readReview(http.postData(reviewUrl + '/retry', { force: true }), text.rescanError), undefined, text.rescanError,
  )

  return (
    <Dialog open onClose={saving ? undefined : onClose} maxWidth="lg" fullWidth onKeyDown={onKeyDown}>
      <DialogTitle sx={{ pb: 1.25 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
          <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{details ? text.label : text.quickTitle} · {row.nombre}</Box>
          <Button size="small" disabled={saving || !editable} onClick={() => { setDetails(!details); setEditing(null); setZoneId(null) }}>
            {details ? text.quickTitle : text.quickDetails}
          </Button>
        </Stack>
        {review && (
          <Stack component="span" direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {image && <Chip size="small" label={text.quickPhoto.replace('{current}', allImages.indexOf(image) + 1).replace('{total}', allImages.length)} />}
            <Chip size="small" color={pendingPhotos.length ? 'warning' : 'success'} label={text.quickPendingPhotos.replace('{count}', pendingPhotos.length)} />
            {remainingModels != null && <Chip size="small" label={text.quickModels.replace('{count}', remainingModels)} />}
            {editable && !review.textScanned && <Chip size="small" label={text.textUnscanned} />}
          </Stack>
        )}
      </DialogTitle>
      <DialogContent dividers>
        {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>{text.quickLoading}</Typography></Stack>}
        {error && <Alert severity="error" sx={{ mb: 1.25 }}>{error} <Button size="small" onClick={() => load()}>{text.quickRetry}</Button></Alert>}
        {review?.status === 'error' && <Alert severity="error">{review.error || text.quickAnalysisError}</Alert>}
        {analysisInProgress && <Alert severity="info">{text.scanningPhotos}</Alert>}
        {editable && !pendingPhotos.length && <Alert severity="success" sx={{ mb: image ? 1.25 : 0 }}>{text.quickDone}</Alert>}
        {pendingPhotos.length > 0 && review?.codexPhoto?.reason && (
          <Typography variant="body2" sx={{ mb: 1, color: '#fbbf24' }}>Codex · {review.codexPhoto.reason}</Typography>
        )}
        {editable && image && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(245px, 285px)' }, gap: 2 }}>
            <Box sx={{ minWidth: 0, py: 1, px: 0.75, display: 'grid', placeItems: 'center', bgcolor: 'rgba(5,10,20,0.7)', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
              <QrReviewImage
                image={{ ...image, findings: zones }}
                src={makeUploadsUrl(image.path)}
                alt={text.quickPhotoAlt}
                editing={editing?.path === image.path ? editing : null}
                selectedId={selected?.id}
                maxHeight="clamp(210px, 54dvh, 580px)"
                onDraw={(box) => setEditing((current) => current?.path === image.path ? { ...current, box } : current)}
              />
            </Box>
            <Stack spacing={1} sx={{ minWidth: 0 }}>
              <Stack direction="row" justifyContent="space-between">
                <Button size="small" aria-label={text.quickPrevious} startIcon={<ChevronLeftIcon />}
                  disabled={saving || photoIndex <= 0} onClick={() => focusPhoto(visiblePhotos[photoIndex - 1].path)}>{text.quickPrevious}</Button>
                <Button size="small" aria-label={text.quickNext} endIcon={<ChevronRightIcon />}
                  disabled={saving || photoIndex >= visiblePhotos.length - 1} onClick={() => focusPhoto(visiblePhotos[photoIndex + 1].path)}>{text.quickNext}</Button>
              </Stack>
              {zones.map((zone) => (
                <Box key={zone.id}>
                  <Button fullWidth size="small" variant={selected?.id === zone.id ? 'outlined' : 'text'} aria-pressed={selected?.id === zone.id}
                    disabled={saving || Boolean(editing)} onClick={() => setZoneId(zone.id)}
                    sx={{ justifyContent: 'flex-start', textAlign: 'left', textTransform: 'none', overflowWrap: 'anywhere' }}>
                    <Box sx={{ minWidth: 0 }}>
                      {zoneLabel(zone, text)}
                      <Typography component="span" display="block" variant="caption" color={zone.decision == null ? 'warning.light' : 'text.secondary'}>
                        {zone.decision == null ? text.review : zone.decision === 'blur' ? text.quickApproved : text.quickDiscarded}
                      </Typography>
                    </Box>
                  </Button>
                  {details && zone.kind !== 'decoded' && (
                    <Stack direction="row" flexWrap="wrap" useFlexGap>
                      <Button size="small" disabled={saving || zone.decision === 'blur'} onClick={() => decide({ path: image.path, findingId: zone.id, decision: 'blur' })}>{text.quickBlurFinding}</Button>
                      <Button size="small" disabled={saving || zone.decision === 'discard'} onClick={() => decide({ path: image.path, findingId: zone.id, decision: 'discard' })}>{text.quickDiscardFinding}</Button>
                    </Stack>
                  )}
                </Box>
              ))}
              {editing?.path === image.path && (
                <Stack spacing={1}>
                  <Typography variant="body2">{text.drawZone}</Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                    {['left', 'top', 'width', 'height'].map((key) => (
                      <TextField key={key} size="small" type="number" label={text[key]}
                        slotProps={{ htmlInput: { min: key === 'left' || key === 'top' ? 0 : 1, step: 1 } }}
                        disabled={saving} value={editing.box[key]}
                        onChange={(event) => {
                          const value = Math.max(0, Math.trunc(Number(event.target.value) || 0))
                          setEditing((current) => ({ ...current, box: { ...current.box, [key]: value } }))
                        }}
                      />
                    ))}
                  </Box>
                  <Button size="small" variant="contained" disabled={saving || !canSaveBox(editing.box, image)} onClick={saveZone}>{text.saveZone}</Button>
                  <Button size="small" disabled={saving} onClick={() => setEditing(null)}>{text.cancel}</Button>
                </Stack>
              )}
              {!editing && (
                <>
                  {selected && <Button size="small" disabled={saving || selected.decision === 'discard' && !details} onClick={startEditing}>
                    {text.adjustBox}{quickMode && <Shortcut>A</Shortcut>}
                  </Button>}
                  {quickMode && pendingPhotos.length > 0 && (
                    <Button size="small" variant="outlined" disabled={saving} onClick={approveModel}>{text.quickApproveModel}</Button>
                  )}
                  {quickMode && repeated.map((handle) => (
                    <Button key={handle} size="small" variant="outlined" color="info" disabled={saving} onClick={() => approveHandle(handle)}>
                      {text.quickRepeated.replace('{count}', pendingHandles.get(handle).count).replace('{handle}', handle)}
                    </Button>
                  ))}
                  <Button size="small" color="error" disabled={saving} onClick={() => setRemoving(image.path)}>{text.removePhoto}</Button>
                </>
              )}
            </Stack>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5 }}>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Button size="small" onClick={retryAnalysis} disabled={saving || loading || analysisInProgress}>{text.rescanPhotos}</Button>
          <Button size="small" onClick={onClose} disabled={saving}>{text.quickClose}</Button>
        </Stack>
        {quickMode && (
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Button variant="outlined" disabled={busy || !pending.length || Boolean(editing)} onClick={() => advancePhoto('discard')}>{text.quickDiscardPhoto}<Shortcut>X</Shortcut></Button>
            <Button variant="contained" disabled={busy || !pending.length || Boolean(editing)} onClick={() => advancePhoto('blur')}>{text.quickBlurPhoto}<Shortcut>D</Shortcut></Button>
          </Stack>
        )}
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
