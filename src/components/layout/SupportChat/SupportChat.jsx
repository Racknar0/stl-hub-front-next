'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import ArrowOutward from '@mui/icons-material/ArrowOutward'
import CasinoOutlined from '@mui/icons-material/CasinoOutlined'
import Close from '@mui/icons-material/Close'
import HelpOutline from '@mui/icons-material/HelpOutline'
import ImageOutlined from '@mui/icons-material/ImageOutlined'
import SendRounded from '@mui/icons-material/SendRounded'
import StarBorderRounded from '@mui/icons-material/StarBorderRounded'
import TipsAndUpdatesOutlined from '@mui/icons-material/TipsAndUpdatesOutlined'
import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined'
import { supportChat } from '@/i18n/supportChat'
import { sendSupportMessage } from '@/services/SupportChatService'
import useStore from '@/store/useStore'
import { getAssetHref, getReportHref, getSearchHref, OPEN_SUPPORT_IMAGE_SEARCH } from './supportChatLinks'
import styles from './SupportChat.module.scss'
import dynamic from 'next/dynamic'
import { createPortal } from 'react-dom'
import ChatPlans from './ChatPlans'
import { plansHref } from '@/helpers/authReturn.mjs'

// La sección de precios (con PayPal y MercadoPago) solo se carga cuando se abre desde el chat
const PricingSection = dynamic(() => import('@/components/home/PricingSection/PricingSection'), { ssr: false })

const topicIcons = { models: ViewInArOutlined, premium: StarBorderRounded, freebies: CasinoOutlined, ai_search: TipsAndUpdatesOutlined }
const featuredTopics = { premium: styles.premiumTopic, freebies: styles.freebiesTopic }
const featuredLinks = { premium: styles.premiumLink, freebies: styles.freebiesLink }
const typingDelay = 620
const placeholder = '/placeholder.svg'

function LiaPortrait({ size, className }) {
  return <Image src="/lia-avatar.webp" alt="" width={size} height={size} className={className} unoptimized />
}

function getThumbnail(image) {
  if (typeof image !== 'string' || !image.trim()) return placeholder
  const path = image.trim().replace(/\\/g, '/')
  if (/^https?:\/\//i.test(path)) return path
  if (path.startsWith('//') || /^[\w+.-]+:/.test(path) || path.split('/').includes('..')) return placeholder
  const base = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/+$/, '')
  return `${base}/${path.replace(/^\/+/, '').replace(/^uploads\//, '')}`
}

function CatalogResults({ results, searchHref, prefix, copy, onNavigate }) {
  const router = useRouter()
  const warmed = useRef(false)
  const warmTimer = useRef(null)
  const cards = (Array.isArray(results) ? results : [])
    .filter((item) => typeof item?.title === 'string' && item.title && getAssetHref(prefix, item.slug))
    .slice(0, 3)

  useEffect(() => () => clearTimeout(warmTimer.current), [])

  function warmDetail(href) {
    if (warmed.current) return
    clearTimeout(warmTimer.current)
    warmTimer.current = setTimeout(() => {
      warmed.current = true
      router.prefetch(href)
    }, 250)
  }

  return (
    <>
      {cards.length > 0 && (
        <ul className={styles.catalogResults}>
          {cards.map((item) => {
            const href = getAssetHref(prefix, item.slug)
            return (
              <li key={item.id ?? item.slug}>
                <Link
                  href={href}
                  className={styles.catalogCard}
                  prefetch={false}
                  onPointerEnter={(event) => { if (event.pointerType === 'mouse') warmDetail(href) }}
                  onPointerLeave={() => clearTimeout(warmTimer.current)}
                  onFocus={() => warmDetail(href)}
                  onBlur={() => clearTimeout(warmTimer.current)}
                  onNavigate={() => {
                    clearTimeout(warmTimer.current)
                    onNavigate(href, copy.openingModel)
                  }}
                >
                  <Image
                    src={getThumbnail(item.image)}
                    alt=""
                    width={60}
                    height={54}
                    unoptimized
                    onError={({ currentTarget }) => {
                      if (currentTarget.getAttribute('src') !== placeholder) currentTarget.src = placeholder
                    }}
                  />
                  <span className={styles.catalogCardText}>
                    <strong>{item.title}</strong>
                    <span className={styles.catalogCardMeta}>
                      <small className={item.isPremium ? styles.premiumBadge : styles.freeBadge}>
                        {item.isPremium ? 'Premium' : copy.free}
                      </small>
                      <span>{copy.model}</span>
                    </span>
                  </span>
                  <ArrowOutward fontSize="inherit" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {searchHref && (
        <Link href={searchHref} prefetch={false} className={styles.moreResults} onNavigate={() => onNavigate(searchHref, copy.openingResults)}>
          {cards.length > 0 ? copy.more : copy.open}<ArrowOutward fontSize="inherit" />
        </Link>
      )}
    </>
  )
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

export default function SupportChat({ open, onOpenChange, compact = false, externalLauncher, assetPath = null }) {
  const pathname = usePathname()
  const [desktop, setDesktop] = useState(false)
  const [locale, setLocale] = useState('en')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(null)
  const [greetingReady, setGreetingReady] = useState(false)
  const [problemOpen, setProblemOpen] = useState(false)
  const [navigationLabel, setNavigationLabel] = useState('')
  // Fijamos la ficha al elegir el plan, aunque se navegue con el chat abierto.
  const [plansModal, setPlansModal] = useState(null)
  const router = useRouter()
  const globalLoading = useStore((state) => state.globalLoading)
  const setGlobalLoading = useStore((state) => state.setGlobalLoading)
  const transcript = useRef(null)
  const problemMenu = useRef(null)
  const launcher = useRef(null)
  const closeButton = useRef(null)
  const sessionId = useRef(null)
  const copy = supportChat[locale]
  const homePlansVisible = useStore((state) => state.homePlansVisible)
  const inConversation = Boolean(input || messages.length || pending || problemOpen)
  const isOpen = open ?? (desktop && (!homePlansVisible || inConversation))
  const englishSite = locale === 'en' || /^\/en(?:\/|$)/.test(pathname || '')
  const prefix = englishSite ? '/en' : ''
  const destinations = {
    models: englishSite ? '/en/free-3d-models' : '/modelos-3d-gratis',
    premium: plansHref(englishSite, assetPath),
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
  }, [isOpen, greetingReady, messages, pending, failed, problemOpen])

  useEffect(() => {
    if (!globalLoading) setNavigationLabel('')
  }, [globalLoading])

  function closeChat() {
    onOpenChange(false)
    const trigger = externalLauncher ?? launcher
    trigger.current?.focus()
  }

  function onNavigate() {
    setProblemOpen(false)
    if (!desktop) onOpenChange(false)
  }

  function navigateToCatalog(href, label) {
    if (href !== `${window.location.pathname}${window.location.search}`) {
      setNavigationLabel(label)
      setGlobalLoading(true)
    }
    setProblemOpen(false)
    onOpenChange(false)
  }

  function showProblem() {
    setProblemOpen(true)
    requestAnimationFrame(() => problemMenu.current?.focus({ preventScroll: false }))
  }

  function openImageSearch() {
    onOpenChange(false)
    window.dispatchEvent(new Event(OPEN_SUPPORT_IMAGE_SEARCH))
  }

  async function ask(request, retry = false) {
    if (pending || !request.message) return
    setPending(true)
    setFailed(null)
    let payload = request
    if (!retry) {
      setInput('')
      setProblemOpen(false)
      setMessages((current) => [...current, { text: request.message, fromVisitor: true }])
    }

    try {
      if (!payload.requestId && globalThis.crypto?.randomUUID) {
        sessionId.current ??= crypto.randomUUID()
        payload = { ...request, sessionId: sessionId.current, requestId: crypto.randomUUID() }
      }
      const reply = await sendSupportMessage(payload)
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
      <span role="status" className="visually-hidden">{globalLoading ? navigationLabel : ''}</span>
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
                  <button type="button" aria-expanded={problemOpen} aria-controls={problemOpen ? 'lia-problem-options' : undefined} onClick={showProblem}>
                    <HelpOutline fontSize="inherit" />{copy.problem.title}
                  </button>
                </div>
              </>
            )}
            {messages.map((message, index) => {
              if (message.fromVisitor) {
                return <p key={index} className={`${styles.bubble} ${styles.visitor}`}>{message.text}</p>
              }
              const replyCopy = Object.hasOwn(supportChat, message.locale) ? supportChat[message.locale] : copy
              const searchHref = getSearchHref(prefix, message.search)
              const exampleHref = getSearchHref(prefix, { q: replyCopy.search.example })
              const actions = Array.isArray(message.actions) ? message.actions : []
              const links = new Set([
                ...actions.map((action) => action === 'plans' ? 'premium' : action),
                message.topic,
              ])
              return (
                <div key={index} lang={message.locale} className={styles.assistantLine}>
                  <LiaPortrait size={27} className={styles.messageAvatar} />
                  <div className={styles.bubble}>
                    <p className={styles.replyText}>{message.text}</p>
                    <CatalogResults results={message.results} searchHref={searchHref} prefix={prefix} copy={replyCopy.search} onNavigate={navigateToCatalog} />
                    {links.has('premium') && (
                      <ChatPlans copy={replyCopy.plans} compareLabel={replyCopy.links.premium} locale={message.locale} onPick={(planId) => (planId ? setPlansModal({ planId, assetPath }) : router.push(destinations.premium))} />
                    )}
                    {Object.keys(destinations).filter((topic) => topic !== 'premium' && links.has(topic) && (topic !== 'models' || !searchHref)).map((topic) => (
                      <Link key={topic} href={destinations[topic]} className={featuredLinks[topic]} onNavigate={onNavigate}>
                        {replyCopy.links[topic]}<ArrowOutward fontSize="inherit" />
                      </Link>
                    ))}
                    {actions.includes('ai_search') && (
                      <Link href={exampleHref} className={styles.replyAction} prefetch={false} onNavigate={() => navigateToCatalog(exampleHref, replyCopy.search.openingResults)}>
                        <TipsAndUpdatesOutlined fontSize="inherit" />{replyCopy.search.tryAi}
                      </Link>
                    )}
                    {actions.includes('image_search') && (
                      <button type="button" className={styles.replyAction} onClick={openImageSearch}>
                        <ImageOutlined fontSize="inherit" />{replyCopy.search.photo}
                      </button>
                    )}
                    {actions.includes('report') && (
                      <button type="button" className={styles.replyAction} onClick={showProblem}>
                        <HelpOutline fontSize="inherit" />{replyCopy.problem.title}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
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
            {problemOpen && (
              <section id="lia-problem-options" ref={problemMenu} tabIndex={-1} className={styles.problemMenu} aria-label={copy.problem.title}>
                <h3>{copy.problem.prompt}</h3>
                <div>
                  {Object.entries(copy.problem.categories).map(([category, title]) => (
                    <Link
                      key={category}
                      href={getReportHref(prefix, category, pathname)}
                      prefetch={false}
                      onNavigate={() => {
                        setProblemOpen(false)
                        onOpenChange(false)
                      }}
                    >
                      {title}<ArrowOutward fontSize="inherit" />
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          <form className={styles.composer} onSubmit={submit}>
            <input aria-label={copy.placeholder} placeholder={copy.placeholder} value={input} maxLength={500} onChange={(event) => setInput(event.target.value)} />
            <button type="submit" aria-label={copy.send} disabled={pending || !input.trim()}><SendRounded fontSize="small" /></button>
          </form>
        </section>
      )}
      {!externalLauncher && (!homePlansVisible || isOpen) && <button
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
            {!compact && <span className={styles.invitation}>{copy.invitation}</span>}
            <LiaPortrait size={53} className={styles.launcherPortrait} />
          </>
        )}
      </button>}
      {/* Fuera del chat (portal al body) para que los modales de pago salgan centrados y completos */}
      {plansModal && createPortal(
        <PricingSection
          key={plansModal.planId}
          paymentOnly
          autoSelectPlanId={plansModal.planId}
          assetPath={plansModal.assetPath}
          onFlowClosed={() => setPlansModal(null)}
        />,
        document.body,
      )}
    </div>
  )
}
