import Link from 'next/link'
import ChevronRight from '@mui/icons-material/ChevronRight'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import LoginOutlined from '@mui/icons-material/LoginOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import NotificationsNone from '@mui/icons-material/NotificationsNone'
import PersonOutline from '@mui/icons-material/PersonOutline'

export default function MobileAccount({
  token, roleId, accountHref, loginHref, unreadCount, isEn, onClose, onLogout, active, onEnter,
}) {
  if (!token) {
    return (
      <Link className="mobile-nav-row" href={loginHref} onClick={onClose} prefetch={false}>
        <LoginOutlined />
        <span>{isEn ? 'Sign in' : 'Iniciar sesión'}</span>
        <ChevronRight />
      </Link>
    )
  }

  const badge = unreadCount > 0 ? (
    <span className="mobile-account-badge">
      {unreadCount}
      <span className="visually-hidden">{isEn ? ' unread notifications' : ' notificaciones sin leer'}</span>
    </span>
  ) : null

  if (!active) {
    return (
      <button type="button" className="mobile-nav-row" data-section="account" onClick={onEnter}>
        <PersonOutline />
        <span>{isEn ? 'My account' : 'Mi cuenta'}</span>
        <span className="mobile-account-alert">
          <NotificationsNone />
          {badge}
        </span>
        <ChevronRight />
      </button>
    )
  }

  return (
    <>
      <Link className="mobile-nav-row" href={accountHref} onClick={onClose} prefetch={false}>
        <PersonOutline />
        <span>{isEn ? 'My profile' : 'Mi perfil'}</span>
        <ChevronRight />
      </Link>
      <Link className="mobile-nav-row" href={`${accountHref}#account-notifications-title`} onClick={onClose} prefetch={false}>
        <NotificationsNone />
        <span>{isEn ? 'Notifications' : 'Notificaciones'}</span>
        {badge}
        <ChevronRight />
      </Link>
      {roleId === 2 && (
        <Link className="mobile-nav-row" href="/dashboard" onClick={onClose} prefetch={false}>
          <DashboardOutlined />
          <span>Dashboard</span>
          <ChevronRight />
        </Link>
      )}
      <button type="button" className="mobile-nav-row is-danger" onClick={() => { onClose(); onLogout() }}>
        <LogoutOutlined />
        <span>{isEn ? 'Sign out' : 'Cerrar sesión'}</span>
      </button>
    </>
  )
}
