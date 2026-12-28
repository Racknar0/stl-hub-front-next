'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined'
import SellOutlinedIcon from '@mui/icons-material/SellOutlined'
import PushPinOutlined from '@mui/icons-material/PushPinOutlined'
import VideoLibraryOutlined from '@mui/icons-material/VideoLibraryOutlined'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined'
import PanoramaOutlined from '@mui/icons-material/PanoramaOutlined'
import OndemandVideoOutlined from '@mui/icons-material/OndemandVideoOutlined'
import LinkOutlined from '@mui/icons-material/LinkOutlined'
import SocialConnections from '../SocialConnections/SocialConnections'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'

const sections = [
  { title: 'Taxonomía', tabs: [['Categorías', '/dashboard/categories'], ['Tags', '/dashboard/tags']] },
  { title: 'Publicaciones', titleEn: 'Publishing', tabs: [
    ['Reels', '/dashboard/reels'],
    ['Vídeos horizontales', '/dashboard/videos-horizontales', 'Horizontal videos'],
    ['Pinterest', '/dashboard/pinterest'],
    ['Enlaces cortos', '/dashboard/enlaces-cortos', 'Short links'],
    ['Banners del home', '/dashboard/hero-banners', 'Homepage banners'],
  ] },
  { title: 'Telegram', tabs: [['Descargas', '/dashboard/telegram-downloader'], ['Organizador', '/dashboard/telegram-organizer']] },
  { title: 'Soporte', titleEn: 'Support', tabs: [['Conversaciones de Lía', '/dashboard/conversaciones', 'Lía conversations'], ['Reportes', '/dashboard/conversaciones/reportes', 'Reports']] },
]

export default function SectionTabs() {
  const pathname = usePathname()
  const isEn = useResolvedLanguage() === 'en'
  const section = sections.find(item => item.tabs.some(([, href]) => pathname === href))
  if (!section) return null

  return (
    <div className="dashboard-section-tabs">
      {/* Las redes conectadas son de todo Publicaciones: se ven encima de sus pestañas */}
      {section.title === 'Publicaciones' && <SocialConnections />}
      <nav aria-label={isEn && section.titleEn ? section.titleEn : `Apartados de ${section.title}`}>
        {section.tabs.map(([label, href, labelEn]) => (
          <Link key={href} href={href} className={pathname === href ? 'is-active' : undefined} aria-current={pathname === href ? 'page' : undefined}>
            {href === '/dashboard/categories' && <CategoryOutlinedIcon sx={{ fontSize: 19 }} />}
            {href === '/dashboard/tags' && <SellOutlinedIcon sx={{ fontSize: 19 }} />}
            {href === '/dashboard/pinterest' && <PushPinOutlined />}
            {href === '/dashboard/reels' && <VideoLibraryOutlined />}
            {href === '/dashboard/videos-horizontales' && <OndemandVideoOutlined />}
            {href === '/dashboard/hero-banners' && <PanoramaOutlined />}
            {href === '/dashboard/enlaces-cortos' && <LinkOutlined />}
            {href === '/dashboard/telegram-downloader' && <DownloadOutlined />}
            {href === '/dashboard/telegram-organizer' && <AccountTreeOutlined />}
            {isEn && labelEn ? labelEn : label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
