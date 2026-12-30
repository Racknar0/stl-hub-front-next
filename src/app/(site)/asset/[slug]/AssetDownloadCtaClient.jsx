"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import LockOutlined from '@mui/icons-material/LockOutlined';
import useStore from '../../../../store/useStore';
import HttpService from '../../../../services/HttpService';
import styles from './AssetSeoBackground.module.css';
import { sendGTMEvent } from '@next/third-parties/google';
import { getCommerceContext, trackCommerce } from '@/helpers/commerce';
import useModelView from '@/hooks/useModelView';
import { useNSFW } from '@/hooks/useNSFW';
import { usePromo } from '../../../../hooks/usePromo';
import { usePremiumAccess } from '../../../../hooks/usePremiumDownloadLock';
import DownloadLimitModal from '../../../../components/common/DownloadLimitModal/DownloadLimitModal';
import ReviewPromptModal from '../../../../components/common/ReviewPromptModal/ReviewPromptModal';
import { shouldShowReviewPrompt, markReviewPromptShown, markReviewDone } from '../../../../services/ReviewService';

// Espera tras una descarga correcta antes de pedir la opinión (el usuario suele estar en la pestaña de MEGA)
const REVIEW_PROMPT_DELAY_MS = 4000;

export default function AssetDownloadCtaClient({ assetId, isPremium = false, isEn = false, isAdult = false }) {
  const token = useStore((s) => s.token);
  const { isConfirmed } = useNSFW();
  useModelView(isAdult && (!token || !isConfirmed) ? null : assetId, 'detail');
  const signal = (name, reason) => trackCommerce(name, { assetId: Number(assetId), surface: 'detail', reason });
  const pathname = usePathname();
  const [downloading, setDownloading] = useState(false);
  const promo = usePromo();
  const { locked: showPremiumLock, active: premiumActive } = usePremiumAccess(isPremium);

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKind, setModalKind] = useState('limit-free');
  const [modalNextReset, setModalNextReset] = useState(null);
  const [modalLimit, setModalLimit] = useState(50);

  // Modal de opinión sobre la web
  const [reviewOpen, setReviewOpen] = useState(false);
  const reviewTimer = useRef(null);
  useEffect(() => () => clearTimeout(reviewTimer.current), []);

  const scheduleReviewPrompt = () => {
    clearTimeout(reviewTimer.current);
    reviewTimer.current = setTimeout(async () => {
      try {
        if (await shouldShowReviewPrompt()) {
          markReviewPromptShown();
          setReviewOpen(true);
        }
      } catch {
        // best-effort: si falla, no se muestra
      }
    }, REVIEW_PROMPT_DELAY_MS);
  };

  const http = useMemo(() => new HttpService(), []);

  const label = downloading
    ? (isEn ? 'Preparing...' : 'Preparando...')
    : (isPremium 
        ? (promo.active ? (isEn ? 'Download (Free Pass) 🎉' : 'Descargar (Free Pass) 🎉') : (isEn ? 'Download (Premium)' : 'Descargar (Premium)')) 
        : (isEn ? 'Download' : 'Descargar'));

  const hint = premiumActive
    ? (isEn ? 'Premium active. You can download this model.' : 'Premium activo. Ya puedes descargar este modelo.')
    : isPremium
    ? (promo.active 
        ? (isEn ? 'Free Pass is active! Enjoy premium downloads.' : '¡Free Pass activo! Disfruta descargas premium.')
        : (isEn ? 'Premium content requires login and an active plan.' : 'El contenido premium requiere login y plan activo.'))
    : (isEn ? 'Free download available now.' : 'Descarga gratuita disponible ahora.');

  const openWindowSafely = () => {
    const win = window.open('about:blank', '_blank');
    return win || null;
  };

  const handleDownload = async () => {
    if (!assetId || downloading) return;
    const access = isPremium && !promo.active ? 'premium' : 'free';
    signal('download_click', access);

    sendGTMEvent({ event: 'download_started',
      asset_id: assetId,
      is_premium: isPremium
    });

    if (!token) {
      signal('login_required', access);
      setModalKind('not-auth');
      setModalNextReset(null);
      setModalOpen(true);
      return;
    }

    setDownloading(true);
    const tmpWin = openWindowSafely();

    try {
      const r = await http.postData(`/assets/${assetId}/request-download`, getCommerceContext());
      const link = r?.data?.link;

      if (link) {
        if (tmpWin) {
          tmpWin.location = link;
        } else if (!window.open(link, '_blank')) {
          signal('download_error', 'window_blocked');
          setModalKind('error');
          setModalOpen(true);
          return;
        }
        scheduleReviewPrompt();
        return;
      }

      if (tmpWin) {
        try { tmpWin.close(); } catch {}
      }
      signal('download_error', 'missing_link');
      setModalKind('error');
      setModalOpen(true);
    } catch (err) {
      if (tmpWin) {
        try { tmpWin.close(); } catch {}
      }

      const status = err?.response?.status;
      const code = err?.response?.data?.code;

      if (status === 401 || code === 'ANONYMOUS_BLOCKED') {
        signal('login_required', access);
        setModalKind('not-auth');
        setModalNextReset(null);
        setModalOpen(true);
        return;
      }

      if (status === 403 && (code === 'NO_SUB' || code === 'EXPIRED')) {
        signal('premium_blocked', code === 'NO_SUB' ? 'no_sub' : 'expired');
        setModalKind(code === 'NO_SUB' ? 'no-sub' : 'expired');
        setModalNextReset(null);
        setModalOpen(true);
        return;
      }

      if (status === 403 && code === 'DAILY_LIMIT_REACHED') {
        const nextReset = err?.response?.data?.nextReset;
        const isSubscribed = err?.response?.data?.isSubscribed;
        const limitVal = err?.response?.data?.limit || (isSubscribed ? 500 : 50);
        signal('download_error', isSubscribed ? 'limit_premium' : 'limit_free');

        setModalKind(isSubscribed ? 'limit-premium' : 'limit-free');
        setModalNextReset(nextReset);
        setModalLimit(limitVal);
        setModalOpen(true);
        return;
      }

      signal('download_error', 'request_failed');
      setModalKind('error');
      setModalOpen(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className={styles.heroActions}>
        <button
          type="button"
          className={`${styles.downloadCta} ${isPremium ? styles.downloadCtaPremium : styles.downloadCtaFree}`}
          onClick={handleDownload}
          disabled={downloading}
          aria-label={showPremiumLock ? `${label} · ${isEn ? 'Premium required' : 'Requiere Premium'}` : label}
          title={label}
        >
          <span className={styles.downloadIcon} aria-hidden>
            {showPremiumLock ? (
              <LockOutlined sx={{ fontSize: 17 }} />
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 3v11m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </span>
          <span>{label}</span>
        </button>
        <p className={styles.downloadHint}>{hint}</p>
      </div>

      <DownloadLimitModal
        assetId={assetId}
        assetPath={pathname}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        kind={modalKind}
        nextReset={modalNextReset}
        limit={modalLimit}
        isEn={isEn}
      />

      <ReviewPromptModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onSubmitted={markReviewDone}
        isEn={isEn}
      />
    </>
  );
}
