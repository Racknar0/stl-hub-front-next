// ╔════════════════════════════════════════════════════════════╗
// ║ BatchFooter.jsx                                            ║
// ║ Pie de la tabla:                                            ║
// ║  - Total GB del batch                                       ║
// ║  - Botón "Confirmar y Subir al Worker"                      ║
// ╚════════════════════════════════════════════════════════════╝
'use client'

import React from 'react'
import { batchAction } from '../batchReadiness.mjs'
import { Box, Button, Typography } from '@mui/material'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import CloudUploadIcon from '@mui/icons-material/CloudUpload'

export default function BatchFooter({
  rows,
  isProcessing,
  isStoppingAll,
  plan,
  waiting,
  preparing,
  filtered,
  text,
  pendingText,
  onShowAll,
  onShowDoubts,
  onShowPhotos,
  onShowMissing,
  handleProcessBatch,
}) {
  const action = batchAction(plan, { filtered, preparing })
  const review = { back: onShowAll, review: onShowDoubts, photosAction: onShowPhotos, missingAction: onShowMissing }[action]
  const label = (text[action] || text.start).replace('{count}', plan.ready.length)
  const upload = isProcessing || !review
  return (
    <Box sx={{ mt: 3, display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
      {pendingText && !isProcessing && (
        <Typography variant="body2" sx={{ color: '#fcd98c', mr: 'auto' }}>
          {action === 'startSome' && <strong>{text.leftOut} · </strong>}
          {pendingText}
        </Typography>
      )}
      <Typography variant="h6" sx={{ color: '#fff' }}>
        <strong>{text.batchTotal}</strong> {(rows.reduce((a, b) => a + Number(b.pesoMB || 0), 0) / 1024).toFixed(2)} GB
      </Typography>
      <Button
        key={upload ? 'upload' : label}
        variant={upload ? 'contained' : 'outlined'}
        color={upload ? 'success' : 'warning'}
        size="large"
        startIcon={upload ? <CloudUploadIcon /> : <FactCheckOutlinedIcon />}
        onClick={review || handleProcessBatch}
        disabled={isProcessing || isStoppingAll || action === 'empty'}
        aria-busy={isProcessing}
        sx={{
          borderRadius: 8,
          textTransform: 'none',
          fontWeight: 700,
          px: 4,
          py: 1.5,
          ...(upload && {
            background: 'linear-gradient(45deg, #008744 30%, #32861b 90%)',
            color: '#fff',
            '&.Mui-disabled': { color: '#d1d5db', background: '#374151' },
          }),
        }}
      >
        {isProcessing ? (waiting ? text.waiting : text.sending) : label}
      </Button>
    </Box>
  )
}
