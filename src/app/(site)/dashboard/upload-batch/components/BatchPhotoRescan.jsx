'use client'

import { useEffect, useState } from 'react'
import { Box, Button, LinearProgress, Tooltip, Typography } from '@mui/material'
import ReplayIcon from '@mui/icons-material/Replay'

const EMPTY_PROGRESS = { total: 0, pending: 0, pendingPhotos: 0, errors: 0 }

export function getPhotoRescanProgress(rows, ids = null) {
  const progress = { ...EMPTY_PROGRESS }
  for (const row of rows) {
    if (ids && !ids.has(row.id)) continue
    const status = row.qrReview?.status
    progress.total++
    if (status === 'pending' || status === 'scanning') {
      progress.pending++
      progress.pendingPhotos += row.imagenes?.length || 0
    }
    if (status === 'error') progress.errors++
  }
  return progress
}

function formatRemainingTime(sample, text) {
  if (!sample) return text.batchCalculatingEta
  const elapsed = (sample.at - sample.from) / 1000
  const completedModels = sample.firstPending - sample.pending
  const completedPhotos = sample.firstPhotos - sample.photos
  if (elapsed < 10 || completedModels < 3) return text.batchCalculatingEta

  const remainingSeconds = completedPhotos > 0 && sample.photos > 0
    ? elapsed * sample.photos / completedPhotos
    : elapsed * sample.pending / completedModels
  if (remainingSeconds < 60) return text.batchEtaUnderMinute

  const minutes = Math.ceil(remainingSeconds / 60)
  const duration = minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`
  return text.batchEta.replace('{time}', duration)
}

export default function BatchPhotoRescan({
  compact = false,
  progress, runKey, text, requesting, running, disabled, onRescan,
}) {
  const { total, pending, pendingPhotos, errors } = progress
  const [sample, setSample] = useState(null)

  useEffect(() => {
    if (!pending) {
      setSample(null)
      return
    }
    const at = Date.now()
    setSample((previous) => {
      if (!previous || previous.runKey !== runKey || pending > previous.pending || pendingPhotos > previous.photos) {
        return { runKey, from: at, at, firstPending: pending, firstPhotos: pendingPhotos, pending, photos: pendingPhotos }
      }
      return { ...previous, at, pending, photos: pendingPhotos }
    })
  }, [pending, pendingPhotos, runKey])

  const processed = total - pending
  const percent = total ? Math.floor(processed / total * 100) : null
  const showProgress = total > 0 || pending > 0
  const title = total
    ? text.batchProgress.replace('{done}', processed).replace('{total}', total)
    : text.batchPhotosPending.replace('{count}', pending)
  const currentSample = sample?.runKey === runKey && sample.pending === pending ? sample : null
  const detail = pending ? formatRemainingTime(currentSample, text) : text.batchProgressDone
  const errorText = errors ? text.batchProgressErrors.replace('{count}', errors) : ''

  return (
    <Box data-qr-control sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Tooltip title={text.batchRescanHint}>
        <span>
          <Button
            variant="outlined"
            size="small"
            aria-label={text.batchRescan}
            startIcon={compact ? undefined : <ReplayIcon />}
            loading={requesting || running}
            loadingPosition={compact ? 'center' : 'start'}
            disabled={disabled}
            onClick={onRescan}
            sx={{
              minWidth: 0, px: 1, py: 0.4, lineHeight: 1.5, fontSize: 12, fontWeight: 700,
              whiteSpace: 'nowrap', textTransform: 'none', borderRadius: 1.25,
              color: '#a5f3fc', borderColor: 'rgba(34, 211, 238, 0.48)', bgcolor: 'rgba(8, 145, 178, 0.14)',
              '&:hover': { borderColor: '#67e8f9', bgcolor: 'rgba(8, 145, 178, 0.26)' },
              '& .MuiButton-startIcon': { ml: 0, mr: 0.5 },
              ...(compact && { width: 24, height: 24, p: 0 }),
            }}
          >
            {compact ? <ReplayIcon sx={{ fontSize: 16 }} /> : running ? text.batchRescanRunning : text.batchRescan}
          </Button>
        </span>
      </Tooltip>
      {showProgress && (!compact || running || pending > 0) && (
        <Box sx={{ minWidth: 142, display: 'grid', gap: 0.25 }}>
          <Box role="status" sx={{ display: 'flex', alignItems: 'baseline', gap: 0.65, flexWrap: 'wrap' }}>
            <Typography component="span" sx={{ color: '#e2f8ff', fontSize: 11, lineHeight: 1.2, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              {title}{percent != null && ` · ${percent}%`}
            </Typography>
            <Typography component="span" sx={{ color: '#a5c1d4', fontSize: 11, lineHeight: 1.2 }}>
              {detail}{errorText && <Box component="span" sx={{ color: '#fca5a5' }}> · {errorText}</Box>}
            </Typography>
          </Box>
          <LinearProgress
            aria-label={title}
            variant={percent == null ? 'indeterminate' : 'determinate'}
            value={percent ?? undefined}
            sx={{ height: 3, borderRadius: 3, bgcolor: 'rgba(103, 232, 249, 0.14)', '& .MuiLinearProgress-bar': { bgcolor: '#22d3ee' } }}
          />
        </Box>
      )}
    </Box>
  )
}
