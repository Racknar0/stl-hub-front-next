'use client'

import { useEffect, useState } from 'react'
import { Alert, Box, Button, LinearProgress, List, ListItemButton, Paper, Stack, Typography } from '@mui/material'
import RefreshRounded from '@mui/icons-material/RefreshRounded'
import { getLiveTranslateHistory, listLiveTranslateHistory } from '@/services/LiveTranslateService'
import { mergeCaptions } from '@/app/talk-with-kraspa/captionFeed'

const copy = {
  es: { title: 'Historial de subtítulos', refresh: 'Actualizar', empty: 'Aún no hay conversaciones guardadas.',
    prompt: 'Elige una conversación para ver sus subtítulos.', older: 'Ver anteriores', error: 'No se pudo cargar el historial.' },
  en: { title: 'Caption history', refresh: 'Refresh', empty: 'There are no saved conversations yet.',
    prompt: 'Select a conversation to see its captions.', older: 'Show older', error: 'Could not load history.' },
}

export default function LiveTranslateHistory({ slug, language }) {
  const labels = copy[language]
  const [page, setPage] = useState({ sessions: [], next: null })
  const [selected, setSelected] = useState(null)
  const [captions, setCaptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingCaptions, setLoadingCaptions] = useState(false)
  const [listError, setListError] = useState(false)
  const [readError, setReadError] = useState(false)
  const [version, setVersion] = useState(0)
  const [before, setBefore] = useState(undefined)
  const listDate = new Intl.DateTimeFormat(language === 'es' ? 'es-CO' : 'en-US', {
    dateStyle: 'medium', timeStyle: 'medium', timeZone: 'America/Bogota',
  })
  const captionTime = new Intl.DateTimeFormat(language === 'es' ? 'es-CO' : 'en-US', {
    timeStyle: 'short', timeZone: 'America/Bogota',
  })

  useEffect(() => {
    const request = new AbortController()
    setLoading(true)
    setListError(false)
    listLiveTranslateHistory(slug, before, request.signal).then((result) => {
      if (!request.signal.aborted) setPage((previous) => before ? { ...result, sessions: [...previous.sessions, ...result.sessions] } : result)
    }).catch(() => {
      if (!request.signal.aborted) setListError(true)
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false)
    })
    return () => request.abort()
  }, [slug, before, version])

  useEffect(() => {
    if (!selected) return
    const request = new AbortController()
    setLoadingCaptions(true)
    setReadError(false)
    getLiveTranslateHistory(slug, selected, request.signal).then((result) => {
      if (!request.signal.aborted) setCaptions(mergeCaptions([], result.captions))
    }).catch(() => {
      if (!request.signal.aborted) setReadError(true)
    }).finally(() => {
      if (!request.signal.aborted) setLoadingCaptions(false)
    })
    return () => request.abort()
  }, [slug, selected, version])

  function refresh() {
    setBefore(undefined)
    setVersion((current) => current + 1)
  }

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1} justifyContent="space-between">
          <Typography variant="h6" component="h2">{labels.title}</Typography>
          <Button startIcon={<RefreshRounded />} onClick={refresh} disabled={loading}>{labels.refresh}</Button>
        </Stack>
        {loading && <LinearProgress />}
        {listError && <Alert severity="error">{labels.error}</Alert>}
        {!loading && !listError && !page.sessions.length && <Typography color="text.secondary">{labels.empty}</Typography>}
        {page.sessions.length > 0 && (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'minmax(160px, 1fr) minmax(0, 2fr)' } }}>
            <Stack>
              <List disablePadding sx={{ maxHeight: 352, overflowY: 'auto' }}>
                {page.sessions.map(({ id, startedAt }) => (
                  <ListItemButton key={id} selected={selected === id} onClick={() => {
                    if (selected === id) return
                    setCaptions([])
                    setSelected(id)
                  }}>
                    {listDate.format(new Date(startedAt))}
                  </ListItemButton>
                ))}
              </List>
              {page.next && <Button onClick={() => setBefore(page.next)} disabled={loading}>{labels.older}</Button>}
            </Stack>
            <Stack sx={{ maxHeight: 480, overflowY: 'auto', px: { sm: 1 } }} divider={<Box sx={{ borderTop: '1px solid', borderColor: 'divider' }} />}>
              {!selected && <Typography variant="body2" color="text.secondary">{labels.prompt}</Typography>}
              {loadingCaptions && <LinearProgress />}
              {readError && <Alert severity="error">{labels.error}</Alert>}
              {!loadingCaptions && !readError && captions.map((caption) => (
                <Box key={caption.id} sx={{ py: 1.25, overflowWrap: 'anywhere' }}>
                  <Typography variant="caption" color="text.secondary">{captionTime.format(new Date(caption.at))} · {caption.source.toUpperCase()} → {caption.target.toUpperCase()}</Typography>
                  <Typography lang={caption.target} sx={{ fontWeight: 700, fontSize: '1rem', whiteSpace: 'break-spaces', tabSize: 4 }}>{caption.translation}</Typography>
                  <Typography lang={caption.source} variant="body2" color="text.secondary" sx={{ whiteSpace: 'break-spaces', tabSize: 4 }}>{caption.original}</Typography>
                </Box>
              ))}
            </Stack>
          </Box>
        )}
      </Stack>
    </Paper>
  )
}
