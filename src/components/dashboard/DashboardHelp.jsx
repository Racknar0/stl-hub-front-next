'use client'

import React, { useEffect, useRef, useState } from 'react'
import Tooltip from '@mui/material/Tooltip'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import './DashboardHelp.scss'

export default function DashboardHelp({ label, es, en }) {
  const english = useResolvedLanguage() === 'en'
  const [mode, setMode] = useState(null)
  const trigger = useRef(null)
  const tip = useRef(null)

  useEffect(() => {
    if (mode !== 'pinned') return
    const dismiss = event => {
      if (!trigger.current?.contains(event.target) && !tip.current?.contains(event.target)) setMode(null)
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [mode])

  return (
    <Tooltip
      arrow
      describeChild
      disableTouchListener
      placement="top"
      enterDelay={200}
      open={mode !== null}
      onOpen={() => setMode(current => current || 'preview')}
      onClose={event => {
        if (mode !== 'pinned' || event?.key === 'Escape' || event?.type === 'blur') setMode(null)
      }}
      slotProps={{ tooltip: { className: 'dashboard-help-tip' }, arrow: { className: 'dashboard-help-arrow' } }}
      title={<span ref={tip}><strong>{label}</strong>{english ? en : es}</span>}
    >
      <button
        ref={trigger}
        type="button"
        className="dashboard-help-button"
        aria-label={(english ? 'Help for ' : 'Ayuda sobre ') + label}
        aria-expanded={mode !== null}
        onClick={event => {
          event.stopPropagation()
          setMode(current => current === 'pinned' ? null : 'pinned')
        }}
        onBlur={() => setMode(null)}
      >!</button>
    </Tooltip>
  )
}
