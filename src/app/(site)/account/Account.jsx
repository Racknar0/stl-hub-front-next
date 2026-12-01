"use client";
import React, { useState, useCallback } from 'react'
import Link from 'next/link';
import CardGiftcardOutlined from '@mui/icons-material/CardGiftcardOutlined';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import NorthEastRounded from '@mui/icons-material/NorthEastRounded';
import NotificationsNone from '@mui/icons-material/NotificationsNone';
import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined';
import './Account.scss'
import axiosInstance from '../../../services/AxiosInterceptor';
import HttpService from '../../../services/HttpService';
import AssetModal from '../../../components/common/AssetModal/AssetModal';
import useStore from '../../../store/useStore';
import useResolvedLanguage from '../../../hooks/useResolvedLanguage';

const copyByLanguage = {
  es: {
    home: 'Inicio', account: 'Mi cuenta', subscription: 'Mi suscripción', state: 'Estado',
    loading: 'Cargando…', loadError: 'No se pudieron cargar todos los datos de tu cuenta.',
    registered: 'Registro', expires: 'Vencimiento', remaining: 'Días restantes', plans: 'Recargar días',
    status: { ACTIVE: 'Activa', EXPIRED: 'Vencida', CANCELED: 'Cancelada' },
    gift: 'Canjear código de regalo', giftCode: 'Código de regalo', giftPlaceholder: 'Ingresa tu código',
    redeem: 'Canjear', redeeming: 'Canjeando…', notifications: 'Notificaciones', cases: 'Mis casos',
    markAll: 'Marcar todas leídas', markRead: 'Marcar como leída', noNotifications: 'Sin notificaciones.',
    viewCase: 'Ver caso', viewAsset: 'Ver modelo', activity: 'Actividad', totalDownloads: 'Descargas totales',
    topCategories: 'Categorías más descargadas', downloadHistory: 'Historial de descargas',
    noDownloads: 'Sin descargas disponibles.', previous: 'Página anterior', next: 'Página siguiente',
    page: (current, total) => `Página ${current} de ${total}`, signIn: 'Iniciar sesión',
    signInPrompt: 'Inicia sesión para consultar tu cuenta.', opening: 'Abriendo…',
    assetError: 'No se pudo abrir la vista previa del modelo.',
  },
  en: {
    home: 'Home', account: 'My account', subscription: 'My subscription', state: 'Status',
    loading: 'Loading…', loadError: 'Some of your account information could not be loaded.',
    registered: 'Registered', expires: 'Expires', remaining: 'Days remaining', plans: 'Top up days',
    status: { ACTIVE: 'Active', EXPIRED: 'Expired', CANCELED: 'Canceled' },
    gift: 'Redeem a gift code', giftCode: 'Gift code', giftPlaceholder: 'Enter your code',
    redeem: 'Redeem', redeeming: 'Redeeming…', notifications: 'Notifications', cases: 'My cases',
    markAll: 'Mark all read', markRead: 'Mark as read', noNotifications: 'No notifications.',
    viewCase: 'View case', viewAsset: 'View model', activity: 'Activity', totalDownloads: 'Total downloads',
    topCategories: 'Most downloaded categories', downloadHistory: 'Download history',
    noDownloads: 'No downloads available.', previous: 'Previous page', next: 'Next page',
    page: (current, total) => `Page ${current} of ${total}`, signIn: 'Sign in',
    signInPrompt: 'Sign in to view your account.', opening: 'Opening…',
    assetError: 'The model preview could not be opened.',
  },
};

function AccountPager({ label, page, pageCount, busy, onPage, copy }) {
  if (pageCount <= 1) return null;

  return (
    <nav className="account-pager" aria-label={label}>
      <button type="button" aria-label={copy.previous} disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeftRounded fontSize="small" />
      </button>
      <span className="account-pager-label" role="status">
        <span aria-hidden="true">{page} / {pageCount}</span>
        <span className="visually-hidden">{copy.page(page, pageCount)}</span>
      </span>
      <button type="button" aria-label={copy.next} disabled={busy || page >= pageCount} onClick={() => onPage(page + 1)}>
        <ChevronRightRounded fontSize="small" />
      </button>
    </nav>
  );
}

function NotificationRow({ notification, supportPath, onRead, onOpenModel, openingAsset, copy, dateLocale }) {
  const { assetId, body, createdAt, isRead, supportCaseId, title } = notification;
  const modelOpening = !supportCaseId && Boolean(assetId) && openingAsset === assetId;
  const classes = `account-notification${isRead ? '' : ' is-unread'}`;
  const actionLabel = supportCaseId ? copy.viewCase : assetId ? copy.viewAsset : copy.markRead;
  const content = (
    <>
      <span className="account-notification-dot" aria-hidden="true" />
      <span className="account-notification-content">
        <strong>{title}</strong>
        {body && <span>{body}</span>}
        <time dateTime={createdAt}>
          {new Date(createdAt).toLocaleString(dateLocale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </time>
      </span>
      {(assetId || supportCaseId || !isRead) && (
        <span className="account-row-action">
          {modelOpening ? copy.opening : actionLabel}
          {assetId || supportCaseId ? <NorthEastRounded /> : <CheckRounded />}
        </span>
      )}
    </>
  );

  if (supportCaseId) {
    return (
      <li>
        <Link className={classes} href={`${supportPath}?case=${supportCaseId}`} onClick={() => onRead(notification)}>
          {content}
        </Link>
      </li>
    );
  }
  if (assetId || !isRead) {
    return (
      <li>
        <button className={classes} type="button" disabled={Boolean(assetId && openingAsset)} onClick={() => {
          onRead(notification);
          if (assetId) onOpenModel(assetId);
        }}>
          {content}
        </button>
      </li>
    );
  }
  return <li><div className={classes}>{content}</div></li>;
}

const Account = () => {
  const token = useStore(s=>s.token);
  const hydrated = useStore(s=>s.hydrated);
  const resolvedLanguage = useResolvedLanguage();
  const isEn = resolvedLanguage === 'en';
  const copy = copyByLanguage[isEn ? 'en' : 'es'];
  const homeHref = isEn ? '/en' : '/';
  const accountPath = isEn ? '/en/account' : '/account';
  const supportPath = isEn ? '/en/soporte' : '/soporte';
  const subscriptionHref = isEn ? '/en/suscripcion' : '/suscripcion';
  const dateLocale = isEn ? 'en-US' : 'es-ES';
  const UPLOAD_BASE = process.env.NEXT_PUBLIC_UPLOADS_BASE || 'http://localhost:3001/uploads';
  const imgUrl = (rel) => {
    if (!rel) return '';
    const s = String(rel).trim();
    if (/^https?:\/\//i.test(s)) return s;
    const clean = s.replace(/\\/g, '/').replace(/^\/+/, '');
    return `${UPLOAD_BASE}/${clean}`;
  };
  const [profile, setProfile] = React.useState(null);
  const [downloads, setDownloads] = React.useState([]);
  const [dlTotal, setDlTotal] = useState(0);
  const [dlPage, setDlPage] = useState(1);
  const [dlLoading, setDlLoading] = useState(false);
  const DL_PAGE_SIZE = 20;
  const [stats, setStats] = React.useState({ totalDownloads: 0, topCategories: [] });
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalAsset, setModalAsset] = React.useState(null);
  const [openingAsset, setOpeningAsset] = React.useState(null);
  const [assetError, setAssetError] = React.useState(false);

  // User notifications
  const [notifs, setNotifs] = useState([]);
  const [notifTotal, setNotifTotal] = useState(0);
  const [notifPage, setNotifPage] = useState(1);
  const [notifLoading, setNotifLoading] = useState(false);
  const NOTIF_PAGE_SIZE = 10;

  // Gift code redeem
  const [redeemCode, setRedeemCode] = React.useState('');
  const [redeemLoading, setRedeemLoading] = React.useState(false);
  const [redeemMsg, setRedeemMsg] = React.useState(null); // { type: 'ok'|'err', text }

  const onRedeemCode = async () => {
    if (redeemLoading || !redeemCode.trim()) return;
    setRedeemLoading(true);
    setRedeemMsg(null);
    try {
      const http = new HttpService();
      const res = await http.postData('/gift-codes/redeem', { code: redeemCode.trim() });
      setRedeemMsg({
        type: 'ok',
        text: isEn
          ? `✓ Code redeemed! You received ${res?.data?.daysGranted || '?'} premium days.`
          : `✓ ¡Código canjeado! Recibiste ${res?.data?.daysGranted || '?'} días premium.`,
      });
      setRedeemCode('');
      // Reload profile to reflect new subscription
      try {
        const p = await axiosInstance.get('/me/profile');
        setProfile(p.data);
      } catch {}
    } catch (e) {
      setRedeemMsg({
        type: 'err',
        text: e?.response?.data?.message || (isEn ? 'Could not redeem code' : 'No se pudo canjear el código'),
      });
    } finally {
      setRedeemLoading(false);
    }
  };

  const fetchDownloads = useCallback(async (page = 1) => {
    setDlLoading(true);
    setLoadError(false);
    try {
      const d = await axiosInstance.get(`/me/downloads?page=${page}&pageSize=${DL_PAGE_SIZE}`);
      setDownloads(d.data?.data || []);
      setDlTotal(d.data?.total || 0);
      setDlPage(page);
    } catch (e) {
      setLoadError(true);
      console.warn('Downloads load error', e?.response?.data || e.message);
    } finally { setDlLoading(false); }
  }, []);

  const fetchUserNotifs = useCallback(async (page = 1) => {
    setNotifLoading(true);
    setLoadError(false);
    try {
      const res = await axiosInstance.get(`/me/notifications?page=${page}&pageSize=${NOTIF_PAGE_SIZE}`);
      setNotifs(res.data?.data || []);
      setNotifTotal(res.data?.total || 0);
      setNotifPage(page);
    } catch (e) {
      setLoadError(true);
      console.warn('Load notifications failed', e);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  const handleMarkAsRead = async (n) => {
    if (n.isRead) return;
    try {
      await axiosInstance.patch(`/me/notifications/${n.id}/read`);
      setNotifs((items) => items.map((item) => item.id === n.id ? { ...item, isRead: true } : item));
    } catch (e) {
      setLoadError(true);
      console.warn('Mark read failed', e);
    }
  };

  const handleMarkAllUserNotifsAsRead = async () => {
    try {
      await axiosInstance.post('/me/notifications/read-all');
      fetchUserNotifs(1);
    } catch (e) {
      setLoadError(true);
      console.warn('Mark all read failed', e);
    }
  };

  React.useEffect(()=>{
    let mounted = true;
    async function load(){
      try {
        setLoading(true);
        setLoadError(false);
        const [p, d, s, n] = await Promise.all([
          axiosInstance.get('/me/profile'),
          axiosInstance.get(`/me/downloads?page=1&pageSize=${DL_PAGE_SIZE}`),
          axiosInstance.get('/me/stats'),
          axiosInstance.get(`/me/notifications?page=1&pageSize=${NOTIF_PAGE_SIZE}`),
        ]);
        if (!mounted) return;
        setProfile(p.data);
        setDownloads(d.data?.data || []);
        setDlTotal(d.data?.total || 0);
        setDlPage(1);
        setStats(s.data || { totalDownloads: 0, topCategories: [] });
        setNotifs(n.data?.data || []);
        setNotifTotal(n.data?.total || 0);
        setNotifPage(1);
      } catch (e) {
        if (mounted) setLoadError(true);
        console.warn('Account load error', e?.response?.data || e.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    if (token) load();
    return ()=>{ mounted = false };
  }, [token]);

  const onClickSeeAsset = async (assetId)=>{
    if (openingAsset) return;
    setOpeningAsset(assetId);
    setAssetError(false);
    try {
      const res = await axiosInstance.get(`/assets/${assetId}`);
      setModalAsset(res.data);
      setModalOpen(true);
    } catch (e) {
      setAssetError(true);
      console.warn('Asset fetch error', e?.response?.data || e.message);
    } finally {
      setOpeningAsset(null);
    }
  };

  const subscription = profile?.subscription;
  const subscriptionStatus = subscription?.status;
  const notificationPages = Math.ceil(notifTotal / NOTIF_PAGE_SIZE);
  const downloadPages = Math.ceil(dlTotal / DL_PAGE_SIZE);
  const loginHref = (isEn ? '/en/login' : '/login') + '?returnTo=' + encodeURIComponent(accountPath);

  const heading = (
    <header className="account-heading">
      <Link href={homeHref} className="account-home">
        <HomeOutlined fontSize="small" />
        {copy.home}
      </Link>
      <h1>{copy.account}</h1>
    </header>
  );

  if (hydrated && !token) {
    return (
      <section className="account container-narrow">
        {heading}
        <div className="account-card account-sign-in">
          <p>{copy.signInPrompt}</p>
          <Link className="account-button account-button-primary" href={loginHref}>{copy.signIn}</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="account container-narrow">
      {heading}

      {loadError && <p className="account-alert" role="status">{copy.loadError}</p>}
      {assetError && <p className="account-alert" role="status">{copy.assetError}</p>}

      <div className="account-grid">
        <div className="account-col-left">
          <section className="account-card" aria-labelledby="account-subscription-title">
            <div className="account-card-heading">
              <h2 id="account-subscription-title">{copy.subscription}</h2>
              {subscriptionStatus && (
                <span className={'account-plan-state ' + (subscriptionStatus === 'ACTIVE' ? 'is-active' : '')}>
                  <span className="visually-hidden">{copy.state} </span>
                  {copy.status[subscriptionStatus] || subscriptionStatus}
                </span>
              )}
            </div>

            {loading && <p className="account-empty" role="status">{copy.loading}</p>}
            {profile && (
              <>
                <dl className="account-profile">
                  <div className="account-profile-email">
                    <dt>Email</dt>
                    <dd>{profile.email}</dd>
                  </div>
                  <div>
                    <dt>{copy.registered}</dt>
                    <dd>{new Date(profile.createdAt).toLocaleDateString(dateLocale)}</dd>
                  </div>
                  <div>
                    <dt>{copy.expires}</dt>
                    <dd>{subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleString(dateLocale) : '—'}</dd>
                  </div>
                  <div>
                    <dt>{copy.remaining}</dt>
                    <dd>{subscription?.daysRemaining ?? 0}</dd>
                  </div>
                </dl>
                <Link href={subscriptionHref} className="account-button account-button-secondary">
                  {copy.plans}
                  <NorthEastRounded />
                </Link>
              </>
            )}

            {token && (
              <form className="account-redeem" onSubmit={(event) => {
                event.preventDefault();
                onRedeemCode();
              }}>
                <label htmlFor="account-gift-code">
                  <CardGiftcardOutlined fontSize="small" />
                  {copy.gift}
                </label>
                <div className="account-redeem-row">
                  <input
                    id="account-gift-code"
                    aria-label={copy.giftCode}
                    type="text"
                    value={redeemCode}
                    onChange={(event) => { setRedeemCode(event.target.value.toUpperCase()); setRedeemMsg(null); }}
                    placeholder={copy.giftPlaceholder}
                    maxLength={30}
                    disabled={redeemLoading}
                  />
                  <button className="account-button account-button-secondary" type="submit" disabled={redeemLoading || !redeemCode.trim()}>
                    {redeemLoading ? copy.redeeming : copy.redeem}
                  </button>
                </div>
                {redeemMsg && (
                  <p className={'account-redeem-message is-' + redeemMsg.type} role="status">{redeemMsg.text}</p>
                )}
              </form>
            )}
          </section>

          <section className="account-card" aria-labelledby="account-notifications-title" aria-busy={notifLoading}>
            <div className="account-card-heading account-notification-heading">
              <h2 id="account-notifications-title"><NotificationsNone fontSize="small" />{copy.notifications}</h2>
              <Link href={supportPath} className="account-button account-button-primary account-cases-button">
                <ConfirmationNumberOutlined fontSize="small" />
                {copy.cases}
              </Link>
            </div>

            {notifs.some((notification) => !notification.isRead) && (
              <div className="account-notification-tools">
                <button type="button" className="account-text-button" onClick={handleMarkAllUserNotifsAsRead} disabled={notifLoading}>
                  <CheckRounded fontSize="small" />
                  {copy.markAll}
                </button>
              </div>
            )}

            {(loading || notifLoading) && !notifs.length && <p className="account-empty" role="status">{copy.loading}</p>}
            {!loading && !notifLoading && !notifs.length && <p className="account-empty">{copy.noNotifications}</p>}
            {notifs.length > 0 && (
              <ul className="account-notifications">
                {notifs.map((notification) => (
                  <NotificationRow
                    key={notification.id}
                    notification={notification}
                    supportPath={supportPath}
                    onRead={handleMarkAsRead}
                    onOpenModel={onClickSeeAsset}
                    openingAsset={openingAsset}
                    copy={copy}
                    dateLocale={dateLocale}
                  />
                ))}
              </ul>
            )}
            <div className="account-notification-pagination">
              <AccountPager label={copy.notifications} page={notifPage} pageCount={notificationPages} busy={notifLoading} onPage={fetchUserNotifs} copy={copy} />
            </div>
          </section>
        </div>

        <section className="account-card account-activity" aria-labelledby="account-activity-title" aria-busy={dlLoading}>
          <div className="account-card-heading">
            <h2 id="account-activity-title"><FileDownloadOutlined fontSize="small" />{copy.activity}</h2>
          </div>
          {!loading && (
            <div className="account-activity-overview">
              <div className="account-activity-metric">
                <strong>{Number(stats.totalDownloads || 0).toLocaleString(dateLocale)}</strong>
                <span>{copy.totalDownloads}</span>
              </div>
              {stats.topCategories?.length > 0 && (
                <div className="account-categories">
                  <h3>{copy.topCategories}</h3>
                  <ul>
                    {stats.topCategories.map((category) => (
                      <li key={category.id}>
                        {isEn ? (category.nameEn || category.name) : category.name}
                        <span>{category.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="account-history-heading">
            <h3>{copy.downloadHistory}</h3>
            <AccountPager label={copy.downloadHistory} page={dlPage} pageCount={downloadPages} busy={dlLoading} onPage={fetchDownloads} copy={copy} />
          </div>
          {(loading || dlLoading) && !downloads.length && <p className="account-empty" role="status">{copy.loading}</p>}
          {!loading && !dlLoading && !downloads.length && <p className="account-empty">{copy.noDownloads}</p>}
          {downloads.length > 0 && (
            <ul className="account-downloads">
              {downloads.map((item, index) => (
                <li key={[item.id, item.downloadedAt, index].join('-')} className="account-download">
                  {item.image ? (
                    <img src={imgUrl(item.image)} alt="" width={48} height={48} loading="lazy" />
                  ) : (
                    <span className="account-download-placeholder"><ViewInArOutlined fontSize="small" /></span>
                  )}
                  <div className="account-download-details">
                    <strong>{item.title}</strong>
                    <time dateTime={item.downloadedAt}>{new Date(item.downloadedAt).toLocaleString(dateLocale)}</time>
                  </div>
                  <button className="account-text-button account-row-action" type="button" disabled={Boolean(openingAsset)} onClick={() => onClickSeeAsset(item.id)}>
                    {openingAsset === item.id ? copy.opening : copy.viewAsset}
                    <NorthEastRounded />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AssetModal open={modalOpen} onClose={() => setModalOpen(false)} asset={modalAsset} />
    </section>
  );
};

export default Account;
