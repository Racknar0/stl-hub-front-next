import { useRef } from 'react'
import { Box } from '@mui/material'

export default function QrReviewImage({ image, src, editing, onDraw, selectedId, alt, maxHeight = 600 }) {
  const anchor = useRef(null)
  const point = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(image.width, Math.round((event.clientX - rect.left) * image.width / rect.width))),
      y: Math.max(0, Math.min(image.height, Math.round((event.clientY - rect.top) * image.height / rect.height))),
    }
  }

  const draw = (event) => {
    const start = anchor.current
    if (!editing || start?.pointerId !== event.pointerId) return
    const end = point(event)
    onDraw({
      left: Math.min(start.x, end.x),
      top: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    })
  }

  const boxes = image.findings.map(finding => ({
    id: finding.id,
    box: editing?.findingId === finding.id ? editing.box : finding.box,
    color: (editing?.findingId || selectedId) === finding.id ? 'info.light' : finding.decision === 'discard' ? 'grey.500' :
      finding.kind === 'text' ? 'secondary.light' : 'warning.main',
  }))

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', minWidth: 0, width: '100%' }}>
      <Box
        onPointerDown={editing ? event => {
          if (event.button !== 0 || !event.currentTarget.clientWidth) return
          event.currentTarget.setPointerCapture(event.pointerId)
          anchor.current = { ...point(event), pointerId: event.pointerId }
          draw(event)
        } : undefined}
        onPointerMove={editing ? draw : undefined}
        onPointerUp={editing ? event => { draw(event); anchor.current = null } : undefined}
        onLostPointerCapture={() => { anchor.current = null }}
        sx={{ position: 'relative', maxWidth: '100%', minWidth: 0, cursor: editing ? 'crosshair' : undefined,
          userSelect: editing ? 'none' : undefined, touchAction: editing ? 'none' : undefined }}
      >
        <Box component="img" loading="lazy" src={src} alt={alt} draggable={false}
          sx={{ display: 'block', maxWidth: '100%', maxHeight, width: 'auto', height: 'auto' }} />
        {image.width > 0 && image.height > 0 && boxes.map(({ id, box, color }) => box && (
          <Box key={id} aria-hidden sx={{
            position: 'absolute',
            boxSizing: 'border-box',
            left: 100 * box.left / image.width + '%',
            top: 100 * box.top / image.height + '%',
            width: 100 * box.width / image.width + '%',
            height: 100 * box.height / image.height + '%',
            border: '3px solid',
            borderColor: color,
            pointerEvents: 'none',
          }} />
        ))}
      </Box>
    </Box>
  )
}
