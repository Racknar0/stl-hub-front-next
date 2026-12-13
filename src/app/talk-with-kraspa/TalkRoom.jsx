'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import GraphicEqRounded from '@mui/icons-material/GraphicEqRounded'
import LockOutlined from '@mui/icons-material/LockOutlined'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined'
import MicOffRounded from '@mui/icons-material/MicOffRounded'
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded'
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded'
import LogoutRounded from '@mui/icons-material/LogoutRounded'
import PowerSettingsNewRounded from '@mui/icons-material/PowerSettingsNewRounded'
import SendRounded from '@mui/icons-material/SendRounded'
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded'
import CheckRounded from '@mui/icons-material/CheckRounded'
import CircularProgress from '@mui/material/CircularProgress'
import {
  defaultRoomSlug, getLiveTranslateRoom, getLiveTranslateStatus, joinLiveTranslateRoom, leaveLiveTranslateRoom, sendLiveTranslateAudio, sendLiveTranslateMessage,
} from '@/services/LiveTranslateService'
import { openCaptionMicrophone } from './microphone'
import { mergeCaptions } from './captionFeed'
import styles from './TalkRoom.module.scss'

const copy = {
  es: {
    live: 'Subtítulos en vivo', language: '¿Cuál es tu rol?', password: 'Contraseña de la sala',
    showPassword: 'Mostrar contraseña', hidePassword: 'Ocultar contraseña',
    join: 'Entrar a la sala', joining: 'Entrando…', joiningHelp: 'Elige tu rol e introduce la contraseña de la sala.',
    captions: 'Conversación', you: 'Tú', both: 'Ambos conectados', spanish: 'español', english: 'inglés', to: 'a', bothDirections: 'y',
    waiting: 'Esperando a la otra persona', waitingFor: 'Esperando a', reconnecting: 'Reconectando…', exit: 'Salir',
    startMic: 'Activar micrófono', muteMic: 'Silenciar micrófono', resumeMic: 'Reactivar micrófono', startingMic: 'Activando…',
    stopMic: 'Desactivar micrófono',
    micOn: 'Micrófono activo', micMuted: 'Micrófono silenciado', micOff: 'Micrófono apagado', speechDetected: 'Voz detectada',
    empty: 'Aún no hay mensajes', emptyHint: 'Al hablar, cada frase aparecerá traducida aquí.',
    translatingVoice: 'Traduciendo voz…', original: 'Original', translation: 'Traducción', jump: 'Ir al último mensaje',
    compose: 'Escribe o pega un mensaje…', send: 'Enviar mensaje', sending: 'Enviando mensaje…',
    copyTranslation: 'Copiar traducción', copied: 'Traducción copiada', COPY_FAILED: 'No se pudo copiar. Puedes seleccionar el texto y copiarlo.',
    INVALID_TEXT: 'Escribe un mensaje de hasta 1500 caracteres.', WAITING_FOR_PARTNER: 'Espera a que la otra persona entre.',
    PLEASE_WAIT: 'Espera un momento antes de enviar otro mensaje.', TEXT_FAILED: 'No se pudo enviar el mensaje. El texto quedó en el campo.',
    WRONG_PASSWORD: 'La contraseña es incorrecta.', NOT_CONFIGURED: 'La sala todavía no tiene contraseña.',
    TOO_MANY_ATTEMPTS: 'Demasiados intentos. Vuelve a probar en unos minutos.',
    ROOM_CLOSED: 'La sala está cerrada. Espera a que el anfitrión la abra.', ROOM_NOT_FOUND: 'No se encontró esta sala.',
    SEAT_TAKEN: 'Ya hay alguien conectado con ese idioma.', INVALID_JOIN: 'Revisa el idioma y la contraseña.',
    SESSION_EXPIRED: 'La sesión terminó. Vuelve a entrar con la contraseña.',
    MIC_UNSUPPORTED: 'Abre la sala en un navegador compatible desde HTTPS o localhost para usar el micrófono.',
    MIC_DENIED: 'Permite acceso al micrófono en el navegador y vuelve a intentarlo.', MIC_FAILED: 'No se pudo usar el micrófono.',
    TRANSLATION_UNAVAILABLE: 'No se pudo traducir la última frase. Puedes seguir hablando.',
    INVALID_AUDIO: 'No se pudo procesar un fragmento de audio.',
    GOOGLE_LIMIT: 'Gemini alcanzó su cuota temporal. Espera un momento antes de seguir.',
    retryVoice: 'Reintentar audio',
    VOICE_RETRYING: 'Hubo un retraso. Reintentando el fragmento de audio…',
    VOICE_RETRY_REQUIRED: 'El audio sigue en espera. Pulsa Reintentar audio para continuar.',
    VOICE_BUFFER_FULL: 'Micrófono pausado. Espera a que salgan los fragmentos pendientes para reactivarlo.',
    UNAVAILABLE: 'No se pudo conectar con la sala.',
  },
  en: {
    live: 'Live captions', language: 'Which role are you?', password: 'Room password',
    showPassword: 'Show password', hidePassword: 'Hide password',
    join: 'Join the room', joining: 'Joining…', joiningHelp: 'Choose your role and enter the room password.',
    captions: 'Conversation', you: 'You', both: 'Both connected', spanish: 'Spanish', english: 'English', to: 'to', bothDirections: 'and',
    waiting: 'Waiting for the other person', waitingFor: 'Waiting for', reconnecting: 'Reconnecting…', exit: 'Leave',
    startMic: 'Turn on microphone', muteMic: 'Mute microphone', resumeMic: 'Unmute microphone', startingMic: 'Starting…',
    stopMic: 'Turn off microphone',
    micOn: 'Microphone on', micMuted: 'Microphone muted', micOff: 'Microphone off', speechDetected: 'Voice detected',
    empty: 'No messages yet', emptyHint: 'As you speak, each phrase will appear here with its translation.',
    translatingVoice: 'Translating voice…', original: 'Original', translation: 'Translation', jump: 'Go to latest message',
    compose: 'Type or paste a message…', send: 'Send message', sending: 'Sending message…',
    copyTranslation: 'Copy translation', copied: 'Translation copied', COPY_FAILED: 'Could not copy. Select the text and copy it manually.',
    INVALID_TEXT: 'Enter a message of up to 1,500 characters.', WAITING_FOR_PARTNER: 'Wait for the other person to join.',
    PLEASE_WAIT: 'Wait a moment before sending another message.', TEXT_FAILED: 'Could not send the message. Your text is still in the field.',
    WRONG_PASSWORD: 'That password is incorrect.', NOT_CONFIGURED: 'This room does not have a password yet.',
    TOO_MANY_ATTEMPTS: 'Too many attempts. Try again in a few minutes.',
    ROOM_CLOSED: 'The room is closed. Wait for the host to open it.', ROOM_NOT_FOUND: 'This room could not be found.',
    SEAT_TAKEN: 'Someone is already connected with that language.', INVALID_JOIN: 'Check the language and password.',
    SESSION_EXPIRED: 'Your session ended. Enter the password to rejoin.',
    MIC_UNSUPPORTED: 'Open the room in a supported browser over HTTPS or localhost to use the microphone.',
    MIC_DENIED: 'Allow microphone access in the browser and try again.', MIC_FAILED: 'Could not use the microphone.',
    TRANSLATION_UNAVAILABLE: 'The last phrase could not be translated. You can keep speaking.',
    INVALID_AUDIO: 'One audio segment could not be processed.',
    GOOGLE_LIMIT: 'Gemini reached a temporary quota. Wait a moment before continuing.',
    retryVoice: 'Retry audio',
    VOICE_RETRYING: 'There was a delay. Retrying the audio…',
    VOICE_RETRY_REQUIRED: 'Your audio is still waiting. Select Retry audio to continue.',
    VOICE_BUFFER_FULL: 'Microphone paused. Wait for pending audio to finish before turning it back on.',
    UNAVAILABLE: 'Could not connect to the room.',
  },
}
const speakers = {
  es: { role: 'Student', name: 'Camilo', language: 'spanish', flag: '/spain-flag-button-round-icon-32.png' },
  en: { role: 'Teacher', name: 'Kraspa', language: 'english', flag: '/united-states-of-america-flag-button-round-icon-32.png' },
}
const languages = Object.keys(speakers)
const messageLimit = 1500
const maxBufferedAudio = 8 * 1024 * 1024
const voiceStatusKeys = {
  starting: 'startingMic', on: 'micOn', speaking: 'speechDetected', translating: 'translatingVoice', muted: 'micMuted',
}
const clock = Object.fromEntries(languages.map((id) => [id, new Intl.DateTimeFormat(id === 'es' ? 'es-CO' : 'en-US', {
  hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota',
})]))

function Flag({ language }) {
  return <Image src={speakers[language].flag} alt="" width={20} height={20} className={styles.flag} unoptimized />
}

function LanguageDirection({ source, target, both = false, labels, className }) {
  return (
    <span className={className} role="img" aria-label={`${labels[speakers[source].language]} ${both ? labels.bothDirections : labels.to} ${labels[speakers[target].language]}`}>
      <Flag language={source} /><span aria-hidden="true">{both ? '↔' : '→'}</span><Flag language={target} />
    </span>
  )
}

function storeSession(key, session) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session))
    else sessionStorage.removeItem(key)
  } catch {}
}

function errorCode(error, fallback) {
  return error.response?.data?.code || fallback
}

export default function TalkRoom({ slug = defaultRoomSlug }) {
  const isDefaultRoom = slug === defaultRoomSlug
  const storageKey = `${slug}-session`
  const [title, setTitle] = useState(isDefaultRoom ? 'Talk with Kraspa' : 'Live Translate')
  const [open, setOpen] = useState(null)
  const [language, setLanguage] = useState('es')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [session, setSession] = useState(null)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState(null)
  const [mic, setMic] = useState('off')
  const [present, setPresent] = useState([])
  const [captions, setCaptions] = useState([])
  const [sending, setSending] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceRetryRequired, setVoiceRetryRequired] = useState(false)
  const [draft, setDraft] = useState('')
  const [sendingText, setSendingText] = useState(false)
  const [textError, setTextError] = useState(null)
  const [copiedCaption, setCopiedCaption] = useState(null)
  const [reconnecting, setReconnecting] = useState(false)
  const [atLatest, setAtLatest] = useState(true)
  const microphone = useRef(null)
  const micButton = useRef(null)
  const copyTimer = useRef(null)
  const connection = useRef(null)
  const cursor = useRef(null)
  const transcript = useRef(null)
  const followTranscript = useRef(true)
  const labels = copy[language]
  const passwordVisibilityLabel = showPassword ? labels.hidePassword : labels.showPassword
  const self = session ? speakers[session.language] : null
  const lobbyError = open === false && error !== 'ROOM_NOT_FOUND' ? 'ROOM_CLOSED' : error
  const peer = speakers[language === 'es' ? 'en' : 'es']
  const waiting = isDefaultRoom ? `${labels.waitingFor} ${peer.name}` : labels.waiting
  const micAction = mic === 'on' ? labels.muteMic : mic === 'muted' ? labels.resumeMic : mic === 'starting' ? labels.startingMic : labels.startMic
  const capturingSpeech = mic === 'on' && speaking
  const voiceState = sending ? 'translating' : capturingSpeech ? 'speaking' : mic
  const voiceExpanded = voiceState !== 'off'
  const voiceStatus = labels[voiceStatusKeys[voiceState]]
  const canSend = !sendingText && !reconnecting && present.length === 2 && draft.trim().length > 0

  const dropSession = useCallback((reason) => {
    microphone.current?.controller.abort()
    microphone.current = null
    connection.current?.controller.abort()
    connection.current = null
    cursor.current = null
    storeSession(storageKey, null)
    setSession(null)
    setMic('off')
    setPresent([])
    setCaptions([])
    setSending(false)
    setSpeaking(false)
    setVoiceRetryRequired(false)
    setDraft('')
    setSendingText(false)
    setTextError(null)
    setCopiedCaption(null)
    clearTimeout(copyTimer.current)
    setReconnecting(false)
    setAtLatest(true)
    if (reason === 'ROOM_CLOSED') setOpen(false)
    setError(reason)
  }, [storageKey])

  const drainVoice = useCallback(async (state) => {
    const { signal } = state.controller
    if (state.sending || !state.paired || !state.queue.length || state.retryRequired || Date.now() < state.retryAt || signal.aborted) return
    state.sending = true
    setSending(true)
    try {
      while (state.queue.length && state.paired && !signal.aborted) {
        const start = Date.now()
        const clip = state.queue[0]
        try {
          await sendLiveTranslateAudio(slug, state.token, clip, signal)
          if (signal.aborted) return
          const roomInBuffer = state.bufferedBytes - clip.audio.length < maxBufferedAudio
          setError((current) => current === 'VOICE_RETRYING' || (current === 'VOICE_BUFFER_FULL' && roomInBuffer) ? null : current)
        } catch (failure) {
          if (signal.aborted) return
          const code = errorCode(failure, 'TRANSLATION_UNAVAILABLE')
          if (code === 'SESSION_EXPIRED' || code === 'ROOM_CLOSED') return dropSession(code)
          if (code === 'WAITING_FOR_PARTNER') {
            state.paired = false
            break
          }
          if (!failure.response || failure.response.status >= 500 || code === 'GOOGLE_LIMIT' || code === 'PLEASE_WAIT') {
            clip.failures += 1
            if (clip.failures >= 3) {
              state.retryRequired = true
              setVoiceRetryRequired(true)
              setError('VOICE_RETRY_REQUIRED')
            } else {
              state.retryAt = Date.now() + (code === 'GOOGLE_LIMIT' ? 6000 : 1000 * clip.failures)
              setError('VOICE_RETRYING')
            }
            break
          }
          setError(code)
        }
        state.queue.shift()
        state.bufferedBytes -= clip.audio.length
        if (state.queue.length) await new Promise((resolve) => setTimeout(resolve, Math.max(0, 360 - (Date.now() - start))))
      }
    } finally {
      state.sending = false
      if (!signal.aborted) setSending(false)
    }
  }, [dropSession, slug])

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey))
      if (saved?.token && (saved.language === 'es' || saved.language === 'en')) {
        setLanguage(saved.language)
        setSession(saved)
        if (saved.title) setTitle(saved.title)
      } else {
        setLanguage(navigator.language.toLowerCase().startsWith('en') ? 'en' : 'es')
      }
    } catch {}
  }, [storageKey])

  useEffect(() => {
    if (session) return
    const request = new AbortController()
    let timer
    async function refresh() {
      try {
        const status = await getLiveTranslateStatus(slug, request.signal)
        if (request.signal.aborted) return
        setTitle(status.title)
        setOpen(status.open)
        if (status.open) setError((current) => current === 'ROOM_CLOSED' ? null : current)
      } catch (failure) {
        if (request.signal.aborted) return
        if (errorCode(failure) === 'ROOM_NOT_FOUND') {
          setOpen(false)
          setError('ROOM_NOT_FOUND')
          return
        }
      }
      timer = window.setTimeout(refresh, 5000)
    }
    void refresh()
    return () => {
      request.abort()
      clearTimeout(timer)
    }
  }, [session, slug])

  useEffect(() => {
    if (!session) return
    const state = {
      token: session.token, controller: new AbortController(), queue: [], sending: false, paired: false,
      bufferedBytes: 0, retryAt: 0, retryRequired: false,
    }
    connection.current = state
    const { signal } = state.controller
    if (cursor.current?.token !== session.token) cursor.current = { token: session.token, after: session.after }
    const checkpoint = cursor.current
    let timer
    setMic('off')
    setSending(false)
    setSpeaking(false)
    setVoiceRetryRequired(false)
    setSendingText(false)
    setCaptions((previous) => mergeCaptions(previous, []))

    async function poll() {
      try {
        const result = await getLiveTranslateRoom(slug, session.token, checkpoint.after, signal)
        if (signal.aborted) return
        state.paired = result.present.length === 2
        setPresent(result.present)
        setReconnecting(false)
        if (result.captions.length) {
          checkpoint.after = Math.max(checkpoint.after, ...result.captions.map(({ id }) => id))
          setCaptions((previous) => mergeCaptions(previous, result.captions).slice(-120))
        }
        void drainVoice(state)
      } catch (failure) {
        if (signal.aborted) return
        const code = errorCode(failure)
        if (code === 'SESSION_EXPIRED' || code === 'ROOM_CLOSED') return dropSession(code)
        setReconnecting(true)
      }
      if (!signal.aborted) timer = window.setTimeout(poll, 850)
    }
    void poll()
    return () => {
      clearTimeout(timer)
      state.controller.abort()
      microphone.current?.controller.abort()
      microphone.current = null
    }
  }, [drainVoice, dropSession, session, slug])

  useEffect(() => {
    if (followTranscript.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [captions])

  async function join(event) {
    event.preventDefault()
    if (joining || open !== true) return
    setJoining(true)
    setError(null)
    try {
      const joined = await joinLiveTranslateRoom(slug, password, language)
      storeSession(storageKey, joined)
      if (joined.title) setTitle(joined.title)
      setSession(joined)
      setPresent([joined.language])
      setPassword('')
      setShowPassword(false)
    } catch (failure) {
      setError(errorCode(failure, 'UNAVAILABLE'))
    } finally {
      setJoining(false)
    }
  }

  function pushClip(clip) {
    const state = connection.current
    if (!state?.paired || state.token !== session.token || state.controller.signal.aborted) return
    state.queue.push({ ...clip, clipId: crypto.randomUUID(), failures: 0 })
    state.bufferedBytes += clip.audio.length
    if (state.bufferedBytes >= maxBufferedAudio && microphone.current?.setMuted) {
      microphone.current.setMuted(true)
      setSpeaking(false)
      setMic('muted')
      if (!state.retryRequired) setError('VOICE_BUFFER_FULL')
    }
    void drainVoice(state)
  }

  function retryVoice() {
    const state = connection.current
    if (!state?.queue.length) return
    state.queue[0].failures = 0
    state.retryRequired = false
    state.retryAt = 0
    setVoiceRetryRequired(false)
    setError(null)
    void drainVoice(state)
  }

  async function toggleMic() {
    if (mic !== 'on' && connection.current?.bufferedBytes >= maxBufferedAudio) {
      setError('VOICE_BUFFER_FULL')
      return
    }
    if (microphone.current?.setMuted) {
      const muted = mic === 'on'
      microphone.current.setMuted(muted)
      if (muted) {
        setSpeaking(false)
        micButton.current?.style.removeProperty('--voice-level')
      }
      setMic(muted ? 'muted' : 'on')
      return
    }
    if (microphone.current) return
    const controller = new AbortController()
    const active = { controller }
    microphone.current = active
    micButton.current?.style.removeProperty('--voice-level')
    setMic('starting')
    setError(null)
    try {
      active.setMuted = await openCaptionMicrophone({
        signal: controller.signal,
        onClip: (clip) => {
          if (microphone.current === active) pushClip(clip)
        },
        onSpeech: (detected) => {
          if (microphone.current !== active) return
          setSpeaking(detected)
          if (!detected) micButton.current?.style.removeProperty('--voice-level')
        },
        onLevel: (level) => {
          if (microphone.current === active) micButton.current?.style.setProperty('--voice-level', String(level))
        },
        onEnded: () => {
          if (microphone.current !== active) return
          controller.abort()
          microphone.current = null
          setSpeaking(false)
          setMic('off')
          setError('MIC_FAILED')
        },
      })
      if (microphone.current === active) setMic('on')
    } catch (failure) {
      if (microphone.current !== active) return
      microphone.current = null
      setMic('off')
      setError(failure.message === 'MIC_UNSUPPORTED' ? 'MIC_UNSUPPORTED' : failure.name === 'NotAllowedError' ? 'MIC_DENIED' : 'MIC_FAILED')
    }
  }

  function stopMic() {
    microphone.current?.controller.abort()
    microphone.current = null
    setSpeaking(false)
    setMic('off')
    window.requestAnimationFrame(() => micButton.current?.focus())
  }

  async function sendText(event) {
    event.preventDefault()
    const state = connection.current
    if (!canSend || !state?.paired || state.token !== session.token) return
    const { signal } = state.controller
    const text = draft
    setSendingText(true)
    setTextError(null)
    try {
      const result = await sendLiveTranslateMessage(slug, session.token, text, signal)
      if (signal.aborted) return
      setDraft((current) => current === text ? '' : current)
      jumpToLatest()
      if (result.caption) setCaptions((previous) => mergeCaptions(previous, [result.caption]).slice(-120))
    } catch (failure) {
      if (signal.aborted) return
      const code = errorCode(failure, 'TEXT_FAILED')
      if (code === 'SESSION_EXPIRED' || code === 'ROOM_CLOSED') return dropSession(code)
      setTextError(code)
    } finally {
      if (!signal.aborted) setSendingText(false)
    }
  }

  function handleComposerKey(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
    event.preventDefault()
    if (canSend) event.currentTarget.form?.requestSubmit()
  }

  async function copyTranslation(caption) {
    try {
      await navigator.clipboard.writeText(caption.translation)
      clearTimeout(copyTimer.current)
      setCopiedCaption(caption.id)
      copyTimer.current = window.setTimeout(() => setCopiedCaption(null), 1800)
    } catch {
      setTextError('COPY_FAILED')
    }
  }

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  function exit() {
    void leaveLiveTranslateRoom(slug, session.token).catch(() => {})
    dropSession(null)
  }

  function jumpToLatest() {
    followTranscript.current = true
    setAtLatest(true)
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }

  return (
    <main className={styles.shell} lang={language} data-joined={Boolean(session)}>
      {session ? (
        <section className={styles.chat} aria-label={labels.captions}>
          <header className={styles.chatHeader}>
            {mic === 'off' ? <div className={styles.avatar} aria-hidden="true"><GraphicEqRounded /></div> : (
              <button className={`${styles.avatar} ${styles.stopMic}`} type="button" onClick={stopMic} aria-label={labels.stopMic} title={labels.stopMic}>
                <PowerSettingsNewRounded aria-hidden="true" />
              </button>
            )}
            <div className={styles.chatIdentity}>
              <h1>{title}</h1>
              <div className={styles.headerMeta}>
                <span className={styles.selfRole}>{labels.you}: {isDefaultRoom && `${self.name} · `}{self.role}</span>
                <div className={styles.presence} role="status"><i data-online={present.length === 2 && !reconnecting} />
                  {reconnecting ? labels.reconnecting : present.length === 2 ? labels.both : waiting}</div>
              </div>
            </div>
            <LanguageDirection source="es" target="en" both labels={labels} className={styles.languagePair} />
            <button className={styles.exit} onClick={exit} type="button" aria-label={labels.exit}><LogoutRounded fontSize="small" /><span>{labels.exit}</span></button>
          </header>
          <div className={styles.conversation}>
            <div ref={transcript} className={styles.transcript} role="log" aria-label={labels.captions} onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget
              const nearBottom = scrollHeight - scrollTop - clientHeight < 72
              followTranscript.current = nearBottom
              setAtLatest(nearBottom)
            }}>
              <div className={styles.messages}>
                {captions.length ? captions.map((caption) => {
                  const own = caption.source === language
                  const speaker = speakers[caption.source]
                  return (
                    <article key={caption.id} className={styles.bubble} data-own={own}>
                      <div className={styles.bubbleHeader}>
                        <strong>{isDefaultRoom ? speaker.name : speaker.role}</strong>
                        {isDefaultRoom && <small className={styles.speakerRole}>{speaker.role}</small>}
                        <LanguageDirection source={caption.source} target={caption.target} labels={labels} className={styles.bubbleFlags} />
                        <time dateTime={new Date(caption.at).toISOString()}>{clock[language].format(caption.at)}</time>
                        <button type="button" className={styles.copyCaption} onClick={() => copyTranslation(caption)}
                          title={copiedCaption === caption.id ? labels.copied : labels.copyTranslation}
                          aria-label={copiedCaption === caption.id ? labels.copied : labels.copyTranslation}>
                          {copiedCaption === caption.id ? <CheckRounded /> : <ContentCopyRounded />}
                        </button>
                      </div>
                      <p lang={own ? caption.source : caption.target} className={styles.primaryText}>
                        {own ? caption.original : caption.translation}
                      </p>
                      <p lang={own ? caption.target : caption.source} title={own ? labels.translation : labels.original} className={styles.secondaryText}>
                        {own ? caption.translation : caption.original}
                      </p>
                    </article>
                  )
                }) : (
                  <div className={styles.empty}><GraphicEqRounded aria-hidden="true" /><strong>{labels.empty}</strong><p>{labels.emptyHint}</p></div>
                )}
              </div>
            </div>
            {!atLatest && <button className={styles.jump} type="button" aria-label={labels.jump} title={labels.jump} onClick={jumpToLatest}><KeyboardArrowDownRounded /></button>}
          </div>
          <footer className={styles.controls}>
            {(textError || error) && <p role="alert" className={styles.roomError}>{labels[textError || error] || labels.UNAVAILABLE}</p>}
            {voiceRetryRequired && <button type="button" className={styles.retryVoice} onClick={retryVoice}>{labels.retryVoice}</button>}
            <form className={styles.composer} data-voice-expanded={voiceExpanded} onSubmit={sendText} method="post">
              <textarea rows={Math.min(4, draft.split('\n').length)} value={draft} onChange={(event) => setDraft(event.target.value)}
                maxLength={messageLimit} onKeyDown={handleComposerKey} aria-label={labels.compose} placeholder={labels.compose} />
              <button type="submit" className={styles.sendButton} disabled={!canSend} aria-label={sendingText ? labels.sending : labels.send} title={labels.send}>
                {sendingText ? <CircularProgress color="inherit" size={17} aria-hidden="true" /> : <SendRounded fontSize="small" />}
              </button>
              <div className={styles.voiceControl} data-voice-state={voiceState} data-speaking={capturingSpeech}>
                <button type="button" ref={micButton} className={styles.micButton} data-active={mic === 'on'} aria-label={micAction} title={micAction}
                  aria-pressed={mic === 'on'} onClick={toggleMic} disabled={mic === 'starting'}>
                  <span className={styles.orbSurface} aria-hidden="true" />
                  {mic === 'muted' ? <MicOffRounded fontSize="small" aria-hidden="true" /> : <GraphicEqRounded fontSize="small" aria-hidden="true" />}
                </button>
                {voiceStatus && (
                  <div className={styles.voiceStatus} role="status">
                    {sending && <CircularProgress size={13} color="inherit" aria-hidden="true" />}
                    <span>{voiceStatus}{sending && capturingSpeech ? ` · ${labels.speechDetected}` : ''}</span>
                  </div>
                )}
              </div>
            </form>
            <span className="visually-hidden" role="status">{sendingText ? labels.sending : copiedCaption ? labels.copied : !voiceExpanded ? labels.micOff : null}</span>
          </footer>
        </section>
      ) : (
        <div className={styles.lobby}>
          <header className={styles.lobbyHeader}>
            <div className={styles.avatar}><GraphicEqRounded aria-hidden="true" /></div>
            <div><span>{labels.live}</span><h1>{title}</h1></div>
          </header>
          <form className={styles.joinPanel} onSubmit={join} method="post">
            <p className={styles.joinHint}>{labels.joiningHelp}</p>
            <fieldset disabled={joining}>
              <legend>{labels.language}</legend>
              <div className={styles.options}>
                {languages.map((id) => (
                  <label key={id} className={styles.option}>
                    <input type="radio" name="language" value={id} checked={language === id} onChange={() => setLanguage(id)}
                      aria-label={[speakers[id].role, isDefaultRoom && speakers[id].name, labels[speakers[id].language]].filter(Boolean).join(', ')} />
                    <span><Flag language={id} /><span className={styles.roleName}>{speakers[id].role}{isDefaultRoom && <small>{speakers[id].name}</small>}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={styles.password}>
              <label htmlFor="talk-room-password">{labels.password}</label>
              <div className={styles.passwordInput}>
                <LockOutlined className={styles.passwordLock} aria-hidden="true" />
                <input id="talk-room-password" type={showPassword ? 'text' : 'password'} name="room-password" autoComplete="current-password"
                  autoCapitalize="none" autoCorrect="off" spellCheck={false} value={password} onChange={(event) => setPassword(event.target.value)}
                  required minLength={4} maxLength={12} pattern="[A-Za-z0-9]{4,12}" disabled={joining} />
                <button type="button" className={styles.passwordToggle} aria-controls="talk-room-password"
                  aria-label={passwordVisibilityLabel} title={passwordVisibilityLabel} disabled={joining}
                  onMouseDown={(event) => event.preventDefault()} onClick={() => setShowPassword((current) => !current)}>
                  {showPassword ? <VisibilityOffOutlined aria-hidden="true" /> : <VisibilityOutlined aria-hidden="true" />}
                </button>
              </div>
            </div>
            <button className={styles.joinButton} type="submit" disabled={joining || open !== true}>{joining ? labels.joining : labels.join}<ArrowForwardRounded /></button>
            {lobbyError && <p role="status" className={styles.error}>{labels[lobbyError] || labels.UNAVAILABLE}</p>}
          </form>
        </div>
      )}
    </main>
  )
}
