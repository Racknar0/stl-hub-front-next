'use client'

import React, { Suspense, useEffect, useRef, useState } from 'react'
import Header from '../Header/Header'
import AuthHeader from './AuthHeader'
import Footer from '../Footer/Footer'
import SubscribeBar from '../BottomBar/SubscribeBar'
import useStore from '../../../store/useStore'
import { usePathname, useSearchParams } from 'next/navigation'
import LanguageOverlay from '../../common/LanguageOverlay/LanguageOverlay'
import StickyNote from '../../common/StickyNote';
import VantaBackground from '../VantaBackground/VantaBackground'
import GlobalLoader from '../../common/GlobalLoader/GlobalLoader'
import SupportChat from '../SupportChat/SupportChat'
import { assetReturnTo } from '@/helpers/authReturn.mjs'

/**
 * Apaga el loader global cuando la ruta termina de cambiar.
 * Vive en su propio componente porque useSearchParams() saca del render en
 * servidor a todo lo que comparta su Suspense: si se llama en Layout, las
 * páginas prerenderizadas salen con el <body> vacío.
 */
function RouteChangeLoaderReset({ setPlanAsset }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const setGlobalLoading = useStore((s) => s.setGlobalLoading)
  const search = searchParams?.toString()

  useEffect(() => {
    const targets = new URLSearchParams(search).getAll('returnTo')
    setPlanAsset(/^\/(?:en\/)?suscripcion\/?$/.test(pathname) && targets.length === 1 ? assetReturnTo(targets[0]) : null)
    const doneTimer = setTimeout(() => setGlobalLoading(false), 120)
    return () => clearTimeout(doneTimer)
  }, [pathname, search, setGlobalLoading, setPlanAsset])

  return null
}

const Layout = ({ children }) => {
  const [hydrated, setHydrated] = useState(false)
  const [chatOpen, setChatOpen] = useState(null)
  const [gameChatOpen, setGameChatOpen] = useState(false)
  const [authChatOpen, setAuthChatOpen] = useState(false)
  const authHelp = useRef(null)
  const token = useStore((s) => s.token)
  const hydrateToken = useStore((s) => s.hydrateToken)
  const hydrateLanguage = useStore((s) => s.hydrateLanguage)
  const globalLoading = useStore((s) => s.globalLoading)
  const setGlobalLoading = useStore((s) => s.setGlobalLoading)
  const pathname = usePathname()
  const isDashboard = pathname?.includes('/dashboard') || pathname?.includes('/admin')
  const isFreebies = /^\/(?:en\/)?freebies\/?$/.test(pathname || '')
  const isAsset = /^\/(?:en\/)?asset\/[^/]+\/?$/.test(pathname || '')
  const [planAsset, setPlanAsset] = useState(null)
  const isPlans = /^\/(?:en\/)?suscripcion\/?$/.test(pathname || '')
  const assetPath = isAsset ? assetReturnTo(pathname) : isPlans ? planAsset : null
  const isPaymentReturn = /^\/(?:en\/)?(?:payment-success|payment\/mercadopago\/callback)\/?$/.test(pathname || '')
  const isAuth = /^\/(?:en\/)?(?:register|login|forgot-password)\/?$/.test(pathname || '')
  const compactHeader = isAuth || isPlans || isPaymentReturn
  const changeChat = compactHeader ? setAuthChatOpen : isFreebies ? setGameChatOpen : setChatOpen

  // El juego y los formularios empiezan despejados sin cambiar el chat del catálogo.
  useEffect(() => {
    setGameChatOpen(false)
    setAuthChatOpen(false)
  }, [pathname])

  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    hydrateToken()
    hydrateLanguage()
    setHydrated(true)
  }, [hydrateToken, hydrateLanguage])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 992 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent))
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Failsafe para evitar overlay "pegado" si una navegación no completa.
  useEffect(() => {
    if (!globalLoading) return
    const safetyTimer = setTimeout(() => setGlobalLoading(false), 8000)
    return () => clearTimeout(safetyTimer)
  }, [globalLoading, setGlobalLoading])

  // Mientras hidrata, evitar flicker en dashboard
  if (isDashboard && !hydrated) return null

  const showLanguageOverlay = !isDashboard && !compactHeader

  return (
    <div className={compactHeader ? 'app-layout auth-layout' : isAsset ? 'app-layout asset-layout' : 'app-layout'}>
      <GlobalLoader />
      <Suspense fallback={null}>
        <RouteChangeLoaderReset setPlanAsset={setPlanAsset} />
      </Suspense>

      {/* Ambient Background */}
      {!isDashboard && !compactHeader && !isMobile && <VantaBackground />}

      {/* Overlay de idioma (primera visita) */}
      {showLanguageOverlay && <LanguageOverlay />}

      {compactHeader ? (
        <AuthHeader helpRef={authHelp} chatOpen={authChatOpen} onToggleHelp={() => setAuthChatOpen(value => !value)} />
      ) : (
        <Header assetPath={assetPath} compactTools={isFreebies} onOpenSupport={!isDashboard ? () => changeChat(true) : undefined} />
      )}
      <main className="app-main">{children}</main>

      {!isDashboard && !compactHeader && !isAsset && <SubscribeBar />}
      {!isDashboard && <Footer />}
      {!isDashboard && (
        <SupportChat
          assetPath={assetPath}
          compact={isFreebies}
          open={compactHeader ? authChatOpen : isFreebies ? gameChatOpen : chatOpen}
          onOpenChange={changeChat}
          externalLauncher={compactHeader ? authHelp : null}
        />
      )}
    </div>
  )
}

export default Layout
