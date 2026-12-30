'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded'
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded'
import { safeReturnTo } from '@/helpers/authReturn.mjs'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import useStore from '@/store/useStore'

function ReturnLink({ home, children }) {
  const params = useSearchParams()
  const destination = safeReturnTo(params?.get('returnTo')) || home
  return <Link href={destination} className="auth-nav__back">{children}</Link>
}

export default function AuthHeader({ helpRef, chatOpen, onToggleHelp }) {
  const isEn = useResolvedLanguage() === 'en'
  const home = isEn ? '/en' : '/'
  const router = useRouter()
  const pathname = usePathname()
  const setLanguage = useStore(s => s.setLanguage)

  function changeLanguage() {
    const lang = isEn ? 'es' : 'en'
    const path = pathname.replace(/^\/en\//, '/')
    setLanguage(lang)
    try { window.localStorage.setItem('lang_chosen', 'true') } catch {}
    router.replace((isEn ? '' : '/en') + path + window.location.search)
  }

  return (
    <header className="auth-nav">
      <Suspense fallback={<span />}>
        <ReturnLink home={home}>
          <ArrowBackRounded fontSize="small" aria-hidden="true" />
          {isEn ? 'Back' : 'Volver'}
        </ReturnLink>
      </Suspense>
      <Link href={home} className="auth-nav__brand" aria-label={isEn ? 'Home' : 'Inicio'}>
        <img src="/nuevo_horizontal.png" alt="STL Gratis" />
      </Link>
      <div className="auth-nav__tools">
        <button type="button" onClick={changeLanguage} aria-label={isEn ? 'Español' : 'English'}>
          {isEn ? 'ES' : 'EN'}
        </button>
        <button
          ref={helpRef}
          type="button"
          aria-label={isEn ? 'Help' : 'Ayuda'}
          aria-expanded={chatOpen}
          aria-controls={chatOpen ? 'stl-support-chat' : undefined}
          onClick={onToggleHelp}
        >
          <HelpOutlineRounded fontSize="small" aria-hidden="true" />
          <span>{isEn ? 'Help' : 'Ayuda'}</span>
        </button>
      </div>
    </header>
  )
}
