'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded'
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded'
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined'
import CardGiftcardRounded from '@mui/icons-material/CardGiftcardRounded'
import ChatOutlined from '@mui/icons-material/ChatOutlined'
import ChevronRight from '@mui/icons-material/ChevronRight'
import CloseRounded from '@mui/icons-material/CloseRounded'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import GridViewOutlined from '@mui/icons-material/GridViewOutlined'
import LayersOutlined from '@mui/icons-material/LayersOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import ScheduleRounded from '@mui/icons-material/ScheduleRounded'
import SearchRounded from '@mui/icons-material/SearchRounded'
import ShuffleRounded from '@mui/icons-material/ShuffleRounded'
import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined'
import MobileAccount from './MobileAccount'
import { menuPlan, mobileCategories } from './mobileNavigation.mjs'
import './MobileMenu.scss'

function CategoryPicker({ categories, loaded, isEn, loginHref, onClose }) {
  const [query, setQuery] = useState('')
  const matches = mobileCategories(categories, isEn, query)
  const placeholder = isEn ? 'Search categories' : 'Buscar categoría'
  return (
    <>
      <label className="mobile-category-filter">
        <SearchRounded />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)}
          aria-label={placeholder} placeholder={placeholder} autoComplete="off" />
      </label>
      <div className="mobile-menu-scroll">
        {loginHref && (
          <Link href={loginHref} className="mobile-menu-login" prefetch={false} onClick={onClose}>
            <LockOutlined />{isEn ? 'Sign in to see the full catalog' : 'Inicia sesión para ver todo el catálogo'}
          </Link>
        )}
        {matches.map(({ id, href, label }) => (
          <Link key={id} className="mobile-list-item" href={href} prefetch={false} onClick={onClose}>
            <span>{label}</span><ChevronRight />
          </Link>
        ))}
        {!matches.length && <p className="mobile-menu-empty" role="status">
          {!loaded ? (isEn ? 'Loading categories…' : 'Cargando categorías…')
            : !categories.length ? (isEn ? 'No categories available.' : 'No hay categorías disponibles.')
              : (isEn ? 'No matches. Try another word.' : 'Sin resultados. Prueba con otra palabra.')}
        </p>}
      </div>
    </>
  )
}

export default function MobileMenu({
  token, profile, roleId, unreadCount, accountHref, loginHref, assetPath,
  categories, collections, loaded, isEn, flagEs, flagEn,
  onLanguage, onLogout, onSearch, onSupport, onClose,
}) {
  const dialog = useRef(null)
  const back = useRef(null)
  const home = useRef(null)
  const lastSection = useRef(null)
  const [section, setSection] = useState('')
  const t = (es, en) => isEn ? en : es
  const search = isEn ? '/en/search' : '/search'
  const plan = menuPlan({ token, profile, isEn, accountHref, assetPath })
  const labels = {
    categories: t('Categorías', 'Categories'),
    collections: t('Colecciones', 'Collections'),
    account: t('Mi cuenta', 'My account'),
  }
  const shortcuts = [
    [DownloadOutlined, t('Más descargados', 'Most downloaded'), search + '?order=downloads'],
    [ScheduleRounded, t('Últimos modelos', 'Latest models'), search],
    [ViewInArOutlined, t('Modelos gratis', 'Free models'), isEn ? '/en/free-3d-models' : '/modelos-3d-gratis'],
    [CardGiftcardRounded, t('Regalos del día', 'Daily gifts'), isEn ? '/en/freebies' : '/freebies'],
  ]

  useLayoutEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])

  useLayoutEffect(() => {
    if (section) back.current?.focus({ preventScroll: true })
    else if (lastSection.current) {
      const { name, scrollTop } = lastSection.current
      home.current.scrollTop = scrollTop
      home.current.querySelector('[data-section="' + name + '"]')?.focus({ preventScroll: true })
      lastSection.current = null
    }
  }, [section])

  function enter(next) {
    lastSection.current = { name: next, scrollTop: home.current.scrollTop }
    setSection(next)
  }

  function close() {
    dialog.current.close()
    onClose()
  }

  const account = <MobileAccount token={token} roleId={roleId} unreadCount={unreadCount} isEn={isEn}
    accountHref={accountHref} loginHref={loginHref} onClose={close} onLogout={onLogout}
    active={section === 'account'} onEnter={() => enter('account')} />

  return (
    <dialog ref={dialog} className="stl-mobile-menu" aria-label={labels[section] || t('Menú', 'Menu')}
      onClick={e => { if (e.target === e.currentTarget) close() }}
      onCancel={e => { e.preventDefault(); if (section) setSection(''); else close() }}>
      <div className="mobile-menu-frame">
        <div className="mobile-menu-head">
          {section ? <>
            <button type="button" ref={back} onClick={() => setSection('')} aria-label={t('Volver al menú', 'Back to menu')}>
              <ArrowBackRounded />
            </button>
            <h2>{labels[section]}</h2>
          </> : <Image src="/nuevo_horizontal.png" alt="STL FREE" width={98} height={38} unoptimized />}
          <button type="button" className="mobile-menu-close" onClick={close} aria-label={t('Cerrar menú', 'Close menu')}>
            <CloseRounded />
          </button>
        </div>

        {!section && <div className="mobile-menu-scroll mobile-menu-home" ref={home}>
          <Link className="mobile-plan" href={plan.href} prefetch={false} onClick={close}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m2 6 5.5 5L12 3l4.5 8L22 6l-2.5 11h-15zM6 21h12" />
            </svg>
            {plan.label}<ArrowForwardRounded />
          </Link>
          <button type="button" className="mobile-nav-row mobile-ai" onClick={() => { close(); onSearch() }}>
            <AutoAwesomeOutlined /><span>{t('Buscar con IA', 'Search with AI')}</span><ChevronRight />
          </button>
          <h3>{t('Explorar', 'Explore')}</h3>
          <div className="mobile-shortcuts">
            {shortcuts.map(([Icon, label, href]) => (
              <Link key={href} href={href} prefetch={false} onClick={close}><Icon /><span>{label}</span></Link>
            ))}
          </div>
          <button type="button" className="mobile-nav-row" data-section="categories" onClick={() => enter('categories')}>
            <GridViewOutlined /><span>{labels.categories}</span><ChevronRight />
          </button>
          {collections.length > 0 &&
            <button type="button" className="mobile-nav-row" data-section="collections" onClick={() => enter('collections')}>
              <LayersOutlined /><span>{labels.collections}</span><ChevronRight />
            </button>}
          <Link href={search + '?randomizer=true'} prefetch={false} className="mobile-nav-row" onClick={close}>
            <ShuffleRounded /><span>Randomizer</span><ChevronRight />
          </Link>
          {account}
          <div className="mobile-menu-languages">
            {[['es', flagEs, 'Español'], ['en', flagEn, 'English']].map(([code, flag, label]) =>
              <button key={code} type="button" aria-label={label} aria-pressed={isEn === (code === 'en')}
                onClick={() => { close(); onLanguage(code) }}>
                <Image src={flag} width={20} height={20} alt="" unoptimized />{code.toUpperCase()}
              </button>
            )}
          </div>
        </div>}

        {section === 'categories' && <CategoryPicker categories={categories} loaded={loaded}
          isEn={isEn} loginHref={!token && loginHref} onClose={close} />}
        {section === 'collections' && <div className="mobile-menu-scroll">
          {collections.map((item, index) => {
            const label = (isEn && item.labelEn) || item.labelEs || item.labelEn || item.slug
            return label && <Link key={item.slug || index} className="mobile-list-item" prefetch={false}
              href={search + '?q=' + encodeURIComponent(label) + '&is_ai_search=true'} onClick={close}>
              <span>{label}</span><ChevronRight />
            </Link>
          })}
        </div>}
        {section === 'account' && <div className="mobile-menu-scroll">{account}</div>}
        {onSupport && <div className="mobile-menu-foot">
          <button type="button" onClick={() => { close(); onSupport() }}>
            <ChatOutlined />{t('Hablar con Lía', 'Chat with Lía')}
          </button>
        </div>}
      </div>
    </dialog>
  )
}
