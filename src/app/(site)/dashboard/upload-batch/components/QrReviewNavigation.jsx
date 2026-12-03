import { Box, Button, Tooltip, Typography } from '@mui/material'

export const qrStatusColors = {
  ok: '#86efac',
  review: '#fde68a',
  confirmed: '#a5d8ff',
  analyzing: '#c4b5fd',
  error: '#fca5a5',
}

const groupsToShow = ['ok', 'review', 'confirmed']

export function getQrReviewGroup(review) {
  switch (review?.status) {
    case 'pending':
    case 'scanning':
      return 'analyzing'
    case 'error':
    case 'review':
      return 'review'
    case 'ready':
      if (review.pending > 0) return 'review'
      return review.corrected > 0 ? 'confirmed' : 'ok'
    default:
      return null
  }
}

export default function QrReviewNavigation({ groups, text, onJump, batchPhotoRescan }) {
  return (
    <Box
      role="group"
      aria-label={text.label}
      data-qr-control
      sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}
    >
      <Typography component="span" sx={{ px: 0.5, color: '#cbd5e1', fontSize: 11, fontWeight: 800, letterSpacing: '0.04em' }}>
        {text.shortLabel}
      </Typography>
      {groupsToShow.map((key) => {
        const color = qrStatusColors[key]
        const count = groups[key].length
        return (
          <Tooltip key={key} title={text[key + 'Hint'] + (count ? ' ' + text.jumpHint : '')}>
            <span>
              <Button
                size="small"
                variant="outlined"
                disabled={count === 0}
                onClick={() => onJump(key)}
                sx={{
                  minWidth: 0,
                  px: 0.75,
                  py: 0.2,
                  gap: 0.5,
                  borderRadius: 1.25,
                  borderColor: 'rgba(148, 163, 184, 0.35)',
                  color,
                  fontSize: 11,
                  lineHeight: 1.5,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  '&:hover': { borderColor: color, bgcolor: 'rgba(148, 163, 184, 0.12)' },
                  '&.Mui-disabled': { color: '#9ca9bb', borderColor: 'rgba(148, 163, 184, 0.24)' },
                  '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: 1 },
                }}
              >
                <Box component="span" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{count}</Box>
                {text[key]}
              </Button>
            </span>
          </Tooltip>
        )
      })}
      {batchPhotoRescan}
      {groups.analyzing.length > 0 && (
        <Typography component="span" sx={{ px: 0.5, color: qrStatusColors.analyzing, fontSize: 11, whiteSpace: 'nowrap' }}>
          {groups.analyzing.length} {text.analyzing.toLowerCase()}
        </Typography>
      )}
    </Box>
  )
}
