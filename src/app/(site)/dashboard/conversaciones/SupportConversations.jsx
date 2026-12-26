'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Box, Button, Chip, FormControlLabel, LinearProgress, List, ListItemButton, Paper, Stack, Switch, Typography } from '@mui/material'
import RefreshOutlined from '@mui/icons-material/RefreshOutlined'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import { listSupportConversations, listSupportConversationTurns } from '@/services/SupportChatService'

const labels = {
  es: {
    title: 'Conversaciones de Lía', refresh: 'Actualizar', conversations: 'Conversaciones',
    empty: 'Todavía no hay conversaciones.', choose: 'Selecciona una conversación para leerla.',
    thread: 'Conversación', visitor: 'Visitante', shortcut: 'Atajo',
    older: 'Cargar mensajes anteriores', more: 'Más conversaciones',
    listError: 'No se pudieron cargar las conversaciones.', threadError: 'No se pudo cargar esta conversación.',
    one: 'pregunta', many: 'preguntas',
    shortcutsTitle: 'Clics en atajos', shortcutsHint: 'Solo pulsaron un botón, sin escribir nada.', last7: 'últimos 7 días',
    showShortcuts: 'Mostrar también los clics sueltos en atajos',
    topics: { premium: 'Ver planes Premium', freebies: 'Modelos gratis', askModel: 'Buscar modelos', models: 'Buscar modelos', ai_search: 'Buscar con IA', download: 'Descargas', other: 'Otros' },
  },
  en: {
    title: 'Lía conversations', refresh: 'Refresh', conversations: 'Conversations',
    empty: 'There are no conversations yet.', choose: 'Select a conversation to read it.',
    thread: 'Conversation', visitor: 'Visitor', shortcut: 'Shortcut',
    older: 'Load earlier messages', more: 'More conversations',
    listError: 'Conversations could not be loaded.', threadError: 'This conversation could not be loaded.',
    one: 'question', many: 'questions',
    shortcutsTitle: 'Shortcut clicks', shortcutsHint: 'They only tapped a button without typing anything.', last7: 'last 7 days',
    showShortcuts: 'Also show single shortcut clicks',
    topics: { premium: 'See Premium plans', freebies: 'Free models', askModel: 'Find models', models: 'Find models', ai_search: 'AI search', download: 'Downloads', other: 'Other' },
  },
}
const emptyPage = { items: [], nextCursor: null }

function Message({ author, children, fromVisitor, lang }) {
  return (
    <Box lang={lang} sx={{
      alignSelf: fromVisitor ? 'flex-end' : 'flex-start',
      maxWidth: { xs: '94%', sm: '84%' },
      px: 1.5, py: 1, border: '1px solid', borderColor: 'divider',
      borderRadius: 2, bgcolor: fromVisitor ? 'action.selected' : 'action.hover',
    }}>
      <Typography variant="caption" sx={{ fontWeight: 700, color: fromVisitor ? 'text.secondary' : 'primary.light' }}>
        {author}
      </Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  )
}

export default function SupportConversations() {
  const lang = useResolvedLanguage()
  const copy = labels[lang]
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-CO', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota',
  }), [lang])
  const [conversations, setConversations] = useState(emptyPage)
  const [thread, setThread] = useState(emptyPage)
  const [selectedId, setSelectedId] = useState(null)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingThread, setLoadingThread] = useState(false)
  const [listError, setListError] = useState(false)
  const [threadError, setThreadError] = useState(false)
  // Apagado: solo conversaciones con alguna pregunta escrita
  const [includeShortcuts, setIncludeShortcuts] = useState(false)
  const [shortcutStats, setShortcutStats] = useState([])
  const listRequest = useRef(null)
  const threadRequest = useRef(null)
  const visibleThread = thread.sessionId === selectedId ? thread : emptyPage

  const loadList = useCallback(async (before) => {
    listRequest.current?.abort()
    const request = new AbortController()
    listRequest.current = request
    setLoadingList(true)
    setListError(false)
    try {
      const page = await listSupportConversations(before, request.signal, { includeShortcuts })
      if (!request.signal.aborted) {
        if (page.shortcutStats) setShortcutStats(page.shortcutStats)
        setConversations((current) => before ? { ...page, items: [...current.items, ...page.items] } : page)
      }
    } catch {
      if (!request.signal.aborted) setListError(true)
    } finally {
      if (!request.signal.aborted) setLoadingList(false)
    }
  }, [includeShortcuts])

  const loadThread = useCallback(async (id, before) => {
    threadRequest.current?.abort()
    const request = new AbortController()
    threadRequest.current = request
    setLoadingThread(true)
    setThreadError(false)
    try {
      const page = await listSupportConversationTurns(id, before, request.signal)
      if (!request.signal.aborted) {
        setThread((current) => ({
          ...page,
          sessionId: id,
          items: before ? [...page.items, ...current.items] : page.items,
        }))
      }
    } catch {
      if (!request.signal.aborted) setThreadError(true)
    } finally {
      if (!request.signal.aborted) setLoadingThread(false)
    }
  }, [])

  useEffect(() => {
    loadList()
    return () => listRequest.current?.abort()
  }, [loadList])

  useEffect(() => {
    if (selectedId) {
      setThread(emptyPage)
      loadThread(selectedId)
    }
    return () => threadRequest.current?.abort()
  }, [selectedId, loadThread])

  const refresh = () => {
    loadList()
    if (selectedId) loadThread(selectedId)
  }

  return (
    <Box component="section" aria-labelledby="lia-history-title">
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <Typography id="lia-history-title" variant="h5" component="h1" fontWeight={750}>{copy.title}</Typography>
        <Button variant="outlined" startIcon={<RefreshOutlined />} onClick={refresh} disabled={loadingList || loadingThread}>
          {copy.refresh}
        </Button>
      </Stack>
      {shortcutStats.length > 0 && (
        <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={700}>{copy.shortcutsTitle}</Typography>
          <Typography variant="caption" color="text.secondary">{copy.shortcutsHint}</Typography>
          <Stack direction="row" gap={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
            {shortcutStats.map((stat) => (
              <Chip
                key={stat.topic}
                variant="outlined"
                label={`${copy.topics[stat.topic] || stat.topic}: ${stat.total} · ${stat.last7Days} ${copy.last7}`}
              />
            ))}
          </Stack>
        </Paper>
      )}
      <FormControlLabel
        sx={{ mb: 1 }}
        control={<Switch size="small" checked={includeShortcuts} onChange={(event) => setIncludeShortcuts(event.target.checked)} />}
        label={<Typography variant="body2">{copy.showShortcuts}</Typography>}
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(240px, 320px) minmax(0, 1fr)' }, gap: 2 }}>
        <Paper component="section" aria-label={copy.conversations} variant="outlined" sx={{ minWidth: 0, alignSelf: 'start' }}>
          {loadingList && <LinearProgress aria-label={copy.conversations} />}
          {listError && <Alert severity="error">{copy.listError}</Alert>}
          {!loadingList && !listError && !conversations.items.length && <Typography sx={{ p: 2 }}>{copy.empty}</Typography>}
          <List disablePadding>
            {conversations.items.map((conversation) => (
              <Box component="li" key={conversation.sessionId}>
                <ListItemButton
                  selected={selectedId === conversation.sessionId}
                  aria-current={selectedId === conversation.sessionId || undefined}
                  onClick={() => setSelectedId(conversation.sessionId)}
                  divider
                  sx={{ display: 'block', minWidth: 0, py: 1.25 }}
                >
                  <Typography variant="body2" fontWeight={650} noWrap>{conversation.question}</Typography>
                  <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                    <Chip size="small" label={conversation.locale.toUpperCase()} />
                    <Typography variant="caption" color="text.secondary">{conversation.turnCount} {conversation.turnCount === 1 ? copy.one : copy.many}</Typography>
                    <Typography component="time" dateTime={conversation.createdAt} variant="caption" color="text.secondary">
                      {dateFormat.format(new Date(conversation.createdAt))}
                    </Typography>
                  </Stack>
                </ListItemButton>
              </Box>
            ))}
          </List>
          {conversations.nextCursor && (
            <Button sx={{ m: 1 }} onClick={() => loadList(conversations.nextCursor)} disabled={loadingList}>{copy.more}</Button>
          )}
        </Paper>
        <Paper component="section" aria-label={copy.thread} aria-busy={loadingThread} variant="outlined" sx={{ minWidth: 0 }}>
          {loadingThread && <LinearProgress aria-label={copy.thread} />}
          {threadError && <Alert severity="error">{copy.threadError}</Alert>}
          {!selectedId && <Typography sx={{ p: 2 }} color="text.secondary">{copy.choose}</Typography>}
          {selectedId && (
            <Stack gap={2} sx={{ p: { xs: 1.5, sm: 2.5 } }}>
              {visibleThread.nextCursor && (
                <Button onClick={() => loadThread(selectedId, visibleThread.nextCursor)} disabled={loadingThread} sx={{ alignSelf: 'center' }}>
                  {copy.older}
                </Button>
              )}
              {visibleThread.items.map((turn) => (
                <Stack key={turn.id} component="article" gap={0.75}>
                  <Typography component="time" dateTime={turn.createdAt} variant="caption" color="text.secondary" sx={{ alignSelf: 'flex-end' }}>
                    {dateFormat.format(new Date(turn.createdAt))}{turn.shortcut && ` · ${copy.shortcut}`}
                  </Typography>
                  <Message author={copy.visitor} fromVisitor>{turn.question}</Message>
                  <Message author="Lía" lang={turn.locale}>{turn.answer}</Message>
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>
      </Box>
    </Box>
  )
}
