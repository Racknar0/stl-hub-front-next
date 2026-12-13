'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Button, Chip, IconButton, InputAdornment, LinearProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import AddRounded from '@mui/icons-material/AddRounded'
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import {
  createLiveTranslateRoom, defaultRoomSlug, listLiveTranslateRooms, roomPath, saveLiveTranslatePassword, setLiveTranslateRoomOpen,
} from '@/services/LiveTranslateService'
import LiveTranslateHistory from './LiveTranslateHistory'

const labels = {
  es: {
    rooms: 'Salas', room: 'Enlace de la sala', visit: 'Ver sala', copy: 'Copiar enlace', copied: 'Enlace copiado.',
    copyError: 'No se pudo copiar. Abre la sala para copiar la URL desde el navegador.',
    password: 'Contraseña de la sala', format: 'De 4 a 12 letras o números.',
    showPassword: 'Mostrar contraseña', hidePassword: 'Ocultar contraseña',
    replace: 'Cambiar la contraseña cierra las sesiones abiertas.',
    save: 'Guardar contraseña', saving: 'Guardando…', saved: 'Contraseña guardada.',
    pending: 'Guarda una contraseña para activar esta sala.',
    open: 'Abierta', closed: 'Cerrada', openRoom: 'Abrir sala', closeRoom: 'Cerrar sala',
    closeHint: 'Al cerrar la sala, ambos participantes salen. El historial queda guardado.',
    opened: 'Sala abierta.', closedStatus: 'Sala cerrada. El historial sigue disponible.',
    newRoom: 'Crear sala', title: 'Nombre de la sala', cancel: 'Cancelar', created: 'Sala creada y abierta.',
    loadError: 'No se pudieron cargar las salas.', saveError: 'No se pudo guardar el cambio.',
  },
  en: {
    rooms: 'Rooms', room: 'Room link', visit: 'View room', copy: 'Copy link', copied: 'Link copied.',
    copyError: 'Could not copy the link. Open the room to copy its URL from the browser.',
    password: 'Room password', format: '4 to 12 letters or digits.',
    showPassword: 'Show password', hidePassword: 'Hide password',
    replace: 'Changing the password signs out both participants.',
    save: 'Save password', saving: 'Saving…', saved: 'Password saved.',
    pending: 'Set a password to activate this room.',
    open: 'Open', closed: 'Closed', openRoom: 'Open room', closeRoom: 'Close room',
    closeHint: 'Closing the room signs out both participants. The transcript stays in history.',
    opened: 'Room opened.', closedStatus: 'Room closed. The transcript is still available.',
    newRoom: 'Create room', title: 'Room name', cancel: 'Cancel', created: 'Room created and opened.',
    loadError: 'Could not load rooms.', saveError: 'Could not save the change.',
  },
}
const validPassword = (password) => /^[A-Za-z0-9]{4,12}$/.test(password)

function PasswordField({ copy, value, onChange, rotating }) {
  const [visible, setVisible] = useState(false)
  const visibilityLabel = visible ? copy.hidePassword : copy.showPassword

  useEffect(() => {
    if (!value) setVisible(false)
  }, [value])

  return (
    <TextField fullWidth required type={visible ? 'text' : 'password'} name="room-password" autoComplete="new-password"
      label={copy.password} value={value} onChange={(event) => onChange(event.target.value)}
      helperText={rotating ? `${copy.format} ${copy.replace}` : copy.format}
      slotProps={{
        htmlInput: { minLength: 4, maxLength: 12, pattern: '[A-Za-z0-9]{4,12}' },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton type="button" edge="end" aria-label={visibilityLabel} title={visibilityLabel}
                onMouseDown={(event) => event.preventDefault()} onClick={() => setVisible((current) => !current)}>
                {visible ? <VisibilityOffOutlined fontSize="small" /> : <VisibilityOutlined fontSize="small" />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }} />
  )
}

function RoomSettings({ room, copy, onChange, onStatus }) {
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const path = roomPath(room.slug)

  async function change(action, notice) {
    if (saving) return
    setSaving(true)
    onStatus(null)
    try {
      onChange(await action())
      onStatus({ type: 'success', key: notice })
    } catch {
      onStatus({ type: 'error', key: 'saveError' })
    } finally {
      setSaving(false)
    }
  }

  async function save(event) {
    event.preventDefault()
    if (!validPassword(password)) return
    await change(async () => {
      const updated = await saveLiveTranslatePassword(room.slug, password)
      setPassword('')
      return updated
    }, 'saved')
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href)
      onStatus({ type: 'success', key: 'copied' })
    } catch {
      onStatus({ type: 'error', key: 'copyError' })
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1}>
          <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{room.title}</Typography>
          <Chip label={room.open ? copy.open : copy.closed} color={room.open ? 'success' : 'default'} size="small" />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{copy.room} · {path}</Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={1}>
          <Button component={Link} href={path} target="_blank" rel="noopener" startIcon={<OpenInNewOutlined />}>{copy.visit}</Button>
          <Button onClick={copyLink} startIcon={<ContentCopyOutlined />}>{copy.copy}</Button>
          <Button variant="outlined" color={room.open ? 'warning' : 'success'} disabled={saving || !room.configured}
            startIcon={room.open ? <LockOutlined /> : <LockOpenOutlined />}
            onClick={() => change(() => setLiveTranslateRoomOpen(room.slug, !room.open), room.open ? 'closedStatus' : 'opened')}>
            {room.open ? copy.closeRoom : copy.openRoom}
          </Button>
        </Stack>
        <Typography variant="body2" color="text.secondary">{room.configured ? copy.closeHint : copy.pending}</Typography>
        <Stack component="form" onSubmit={save} spacing={2}>
          <PasswordField copy={copy} value={password} onChange={setPassword} rotating={room.configured} />
          <Button type="submit" variant="contained" sx={{ alignSelf: 'flex-start' }}
            disabled={saving || !validPassword(password)}>{saving ? copy.saving : copy.save}</Button>
        </Stack>
      </Stack>
    </Paper>
  )
}

export default function LiveTranslateSettings() {
  const language = useResolvedLanguage()
  const copy = labels[language]
  const [rooms, setRooms] = useState([])
  const [slug, setSlug] = useState(defaultRoomSlug)
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null)
  const selected = rooms.find((room) => room.slug === slug)

  useEffect(() => {
    const request = new AbortController()
    listLiveTranslateRooms(request.signal).then(setRooms).catch(() => {
      if (!request.signal.aborted) setStatus({ type: 'error', key: 'loadError' })
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false)
    })
    return () => request.abort()
  }, [])

  async function create(event) {
    event.preventDefault()
    if (saving || title.trim().length < 2 || !validPassword(password)) return
    setSaving(true)
    setStatus(null)
    try {
      const room = await createLiveTranslateRoom(title, password)
      setRooms((current) => [...current, room])
      setSlug(room.slug)
      setTitle('')
      setPassword('')
      setCreating(false)
      setStatus({ type: 'success', key: 'created' })
    } catch {
      setStatus({ type: 'error', key: 'saveError' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 900 }}>
      <Stack direction="row" flexWrap="wrap" useFlexGap gap={2} alignItems="center" justifyContent="space-between">
        <Typography variant="h4" component="h1">Live Translate</Typography>
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => { setCreating(true); setStatus(null) }}
          disabled={creating || loading}>{copy.newRoom}</Button>
      </Stack>
      {loading && <LinearProgress />}
      {status && <Alert severity={status.type}>{copy[status.key]}</Alert>}
      {creating && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack component="form" onSubmit={create} spacing={2}>
            <TextField autoFocus required label={copy.title} value={title} onChange={(event) => setTitle(event.target.value)}
              slotProps={{ htmlInput: { minLength: 2, maxLength: 70 } }} />
            <PasswordField copy={copy} value={password} onChange={setPassword} />
            <Stack direction="row" spacing={1}>
              <Button type="submit" variant="contained" disabled={saving || title.trim().length < 2 || !validPassword(password)}>
                {saving ? copy.saving : copy.newRoom}
              </Button>
              <Button disabled={saving} onClick={() => { setCreating(false); setTitle(''); setPassword('') }}>{copy.cancel}</Button>
            </Stack>
          </Stack>
        </Paper>
      )}
      {selected && (
        <>
          <TextField select label={copy.rooms} value={slug} onChange={(event) => { setSlug(event.target.value); setStatus(null) }}>
            {rooms.map((room) => <MenuItem key={room.slug} value={room.slug}>{room.title}</MenuItem>)}
          </TextField>
          <RoomSettings key={slug} room={selected} copy={copy} onStatus={setStatus}
            onChange={(updated) => setRooms((current) => current.map((room) => room.slug === updated.slug ? updated : room))} />
          <LiveTranslateHistory key={`${slug}-${selected.open}`} slug={slug} language={language} />
        </>
      )}
    </Stack>
  )
}
