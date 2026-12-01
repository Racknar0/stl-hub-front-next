'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import ArrowOutward from '@mui/icons-material/ArrowOutward'
import CasinoOutlined from '@mui/icons-material/CasinoOutlined'
import Close from '@mui/icons-material/Close'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import SendRounded from '@mui/icons-material/SendRounded'
import StarBorderRounded from '@mui/icons-material/StarBorderRounded'
import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined'
import { supportChat } from '@/i18n/supportChat'
import { sendSupportMessage } from '@/services/SupportChatService'
import useStore from '@/store/useStore'
import styles from './SupportChat.module.scss'

const topicIcons = { models: ViewInArOutlined, download: DownloadOutlined, premium: StarBorderRounded, freebies: CasinoOutlined }
const featuredTopics = { premium: styles.premiumTopic, freebies: styles.freebiesTopic }
const featuredLinks = { premium: styles.premiumLink, freebies: styles.freebiesLink }
const typingDelay = 620

function LiaPortrait({ size, className }) {
  return <Image src="/lia-avatar.webp" alt="" width={size} height={size} className={className} unoptimized />
}

function getChatLocale(pathname) {
  if (/^\/en(?:\/|$)/.test(pathname || '')) return 'en'
  const browserLocale = navigator.language?.split('-')[0].toLowerCase()
  let siteLocale
  try {
    siteLocale = localStorage.getItem('lang')
  } catch {}
  return [siteLocale, browserLocale].find((code) => Object.hasOwn(supportChat, code)) ?? 'en'
}

export default function SupportChat({ open, onOpenChange }) {
  const pathname = usePathname()
  const [desktop, setDesktop] = useState(false)
  const [locale, setLocale] = useState('en')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(null)
  const [greetingReady, setGreetingReady] = useState(false)
  const transcript = useRef(null)
  const launcher = useRef(null)
  const closeButton = useRef(null)
  const sessionId = useRef(null)
  const copy = supportChat[locale]
  const isOpen = open ?? desktop
  const englishSite = /^\/en(?:\/|$)/.test(pathname || '')
  const destinations = {
    models: englishSite ? '/en/free-3d-models' : '/modelos-3d-gratis',
    premium: englishSite ? '/en/suscripcion' : '/suscripcion',
    freebies: englishSite ? '/en/freebies' : '/freebies',
  }

  useEffect(() => {
    const media = window.matchMedia('(min-width: 993px)')
    const sync = () => setDesktop(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const syncLocale = () => setLocale(getChatLocale(pathname))
    syncLocale()
    // La preferencia del sitio se guarda al terminar la actualización del store.
    return useStore.subscribe(() => queueMicrotask(syncLocale))
  }, [pathname])

  useEffect(() => {
    if (open === true) closeButton.current?.focus()
  }, [open])

  useEffect(() => {
    if (!isOpen || greetingReady) return
    const timer = setTimeout(() => setGreetingReady(true), typingDelay)
    return () => clearTimeout(timer)
  }, [isOpen, greetingReady])

  useEffect(() => {
    const element = transcript.current
    if (element) element.scrollTop = element.scrollHeight
  }, [isOpen, greetingReady, messages, pending, failed])

  function closeChat() {
    onOpenChange(false)
    launcher.current?.focus()
  }

  async function ask(request, retry = false) {
    if (pending || !request.message) return
    setPending(true)
    setFailed(null)
    let payload = request
    if (!retry) {
      setInput('')
      setMessages((current) => [...current, { text: request.message, fromVisitor: true }])
    }

    try {
      if (!payload.requestId && globalThis.crypto?.randomUUID) {
        sessionId.current ??= crypto.randomUUID()
        payload = { ...request, sessionId: sessionId.current, requestId: crypto.randomUUID() }
      }
      const [reply] = await Promise.all([
        sendSupportMessage(payload),
        new Promise((resolve) => setTimeout(resolve, typingDelay)),
      ])
      setMessages((current) => [...current, reply])
    } catch {
      setFailed(payload)
    } finally {
      setPending(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    ask({ message: input.trim(), locale })
  }

  return (
    <div className={styles.dock} lang={locale}>
      {isOpen && (
        <section
          id="stl-support-chat"
          className={styles.panel}
          aria-labelledby="stl-support-chat-title"
          onKeyDown={(event) => { if (event.key === 'Escape') closeChat() }}
        >
          <header className={styles.header}>
            <LiaPortrait size={44} className={styles.avatar} />
            <div className={styles.identity}>
              <h2 id="stl-support-chat-title">Lía</h2>
              <p><span aria-hidden="true" />{copy.status}</p>
            </div>
            <button ref={closeButton} type="button" className={styles.close} aria-label={copy.close} onClick={closeChat}>
              <Close fontSize="small" />
            </button>
          </header>

          <div ref={transcript} className={styles.transcript} role="log" aria-label={copy.open}>
            {greetingReady && (
              <>
                <div className={styles.assistantLine}>
                  <LiaPortrait size={27} className={styles.messageAvatar} />
                  <p className={styles.bubble}>{copy.greeting}</p>
                </div>
                <div className={styles.topics}>
                  {Object.entries(copy.topics).map(([topic, message]) => {
                    const Icon = topicIcons[topic]
                    const hint = copy.featuredHints[topic]
                    return (
                      <button
                        key={topic}
                        type="button"
                        className={featuredTopics[topic]}
                        onClick={() => ask({ message, locale, topic })}
                        disabled={pending}
                      >
                        <Icon fontSize="inherit" />
                        <span>
                          {message}
                          {hint && <small>{hint}</small>}
                        </span>
                        {hint && <ArrowOutward className={styles.topicArrow} fontSize="inherit" />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
            {messages.map((message, index) => message.fromVisitor ? (
              <p key={index} className={`${styles.bubble} ${styles.visitor}`}>{message.text}</p>
            ) : (
              <div key={index} lang={message.locale} className={styles.assistantLine}>
                <LiaPortrait size={27} className={styles.messageAvatar} />
                <div className={styles.bubble}>
                  {message.text}
                  {destinations[message.topic] && (
                    <Link
                      href={destinations[message.topic]}
                      className={featuredLinks[message.topic]}
                      onClick={() => { if (!desktop) onOpenChange(false) }}
                    >
                      {supportChat[message.locale].links[message.topic]}<ArrowOutward fontSize="inherit" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
            {(!greetingReady || pending) && (
              <div className={styles.assistantLine}>
                <LiaPortrait size={27} className={styles.messageAvatar} />
                <div className={`${styles.bubble} ${styles.typing}`} role="status">
                  <span className="visually-hidden">{copy.waiting}</span>
                  <span className={styles.typingDots} aria-hidden="true"><i /><i /><i /></span>
                </div>
              </div>
            )}
            {failed && (
              <div className={styles.error}>
                {copy.error} <button type="button" onClick={() => ask(failed, true)}>{copy.retry}</button>
              </div>
            )}
          </div>

          <form className={styles.composer} onSubmit={submit}>
            <div className={styles.composerRow}>
              <input aria-label={copy.placeholder} aria-describedby="stl-support-chat-history" placeholder={copy.placeholder} value={input} maxLength={500} onChange={(event) => setInput(event.target.value)} />
              <button type="submit" aria-label={copy.send} disabled={pending || !input.trim()}><SendRounded fontSize="small" /></button>
            </div>
            <p id="stl-support-chat-history">{copy.historyNotice}</p>
          </form>
        </section>
      )}
      <button
        ref={launcher}
        type="button"
        className={styles.launcher}
        aria-label={isOpen ? copy.close : copy.open}
        aria-controls={isOpen ? 'stl-support-chat' : undefined}
        aria-expanded={isOpen}
        onClick={() => onOpenChange(!isOpen)}
      >
        {isOpen ? (
          <span className={styles.launcherClose}><Close /></span>
        ) : (
          <>
            <span className={styles.invitation}>{copy.invitation}</span>
            <LiaPortrait size={53} className={styles.launcherPortrait} />
          </>
        )}
      </button>
    </div>
  )
}
