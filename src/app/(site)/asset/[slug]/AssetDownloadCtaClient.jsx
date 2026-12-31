"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import LockOutlined from '@mui/icons-material/LockOutlined';
import useStore from '../../../../store/useStore';
import HttpService from '../../../../services/HttpService';
import styles from './AssetSeoBackground.module.css';
import { sendGTMEvent } from '@next/third-parties/google';
import { startAssetDownload } from '@/helpers/assetDownload.mjs';
import { takeAssetDownloadIntent } from '@/helpers/assetDownloadIntent.mjs';
import { requiresVerification } from '@/helpers/downloadVerification.mjs';
import { rememberActivationAsset } from '@/helpers/authReturn.mjs';
import DownloadVerification from '@/components/common/DownloadLimitModal/DownloadVerification';
import { getCommerceContext, trackCommerce } from '@/helpers/commerce';
import useModelView from '@/hooks/useModelView';
import { useNSFW } from '@/hooks/useNSFW';
import { usePromo } from '../../../../hooks/usePromo';
import { usePremiumAccess } from '../../../../hooks/usePremiumDownloadLock';
import DownloadLimitModal from '../../../../components/common/DownloadLimitModal/DownloadLimitModal';
import ReviewPromptModal from '../../../../components/common/ReviewPromptModal/ReviewPromptModal';
import { shouldShowReviewPrompt, markReviewPromptShown, markReviewDone } from '../../../../services/ReviewService';

// Espera tras abrir el enlace antes de pedir la opinión (el usuario suele estar en la pestaña de MEGA)
const REVIEW_PROMPT_DELAY_MS = 4000;

export default function AssetDownloadCtaClient({ assetId, modelTitle, modelImage, modelSizeBytes, isPremium = false, isEn = false, isAdult = false }) {
  const token = useStore((s) => s.token);
  const hydrated = useStore((s) => s.hydrated);
  const userId = useStore((s) => s.userId);
  const [verification, setVerification] = useState(null);
  const { isConfirmed } = useNSFW();
  useModelView(isAdult && (!token || !isConfirmed) ? null : assetId, 'detail');
  const signal = (name, reason) => trackCommerce(name, { assetId: Number(assetId), surface: 'detail', reason });
  const pathname = usePathname();
  const [downloading, setDownloading] = useState(false);
  const downloadButton = useRef(null);
  const pending = useRef(null);
  const promo = usePromo();
  const { locked: showPremiumLock, active: premiumActive } = usePremiumAccess(isPremium);

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKind, setModalKind] = useState('limit-free');
  const [modalNextReset, setModalNextReset] = useState(null);
  const [modalLimit, setModalLimit] = useState(50);

  // Tras el registro, el campo que abrió la oferta ya se desmontó.
  useEffect(() => {
    if (!modalOpen && modalKind === 'no-sub' && document.activeElement === document.body) {
      downloadButton.current?.focus({ preventScroll: true });
    }
  }, [modalOpen, modalKind]);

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

  useEffect(() => {
    // Un cierre de sesión en otra pestaña invalida también la oferta anterior.
    function syncSession(event) {
      if (event.storageArea !== window.localStorage || (event.key !== 'token' && event.key !== null)) return;
      pending.current?.abort();
      useStore.getState().hydrateToken();
      setModalOpen(false);
      setVerification(null);
    }
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener('storage', syncSession);
      pending.current?.abort();
    };
  }, [assetId]);

  useEffect(() => {
    // Solo el botón grande de la vista previa expresa intención de descarga.
    // Una URL compartida o «Ver página» permite mirar la ficha antes de registrarse.
    if (!hydrated || !takeAssetDownloadIntent(pathname) || token || isAdult) return;
    const access = isPremium && !promo.active ? 'premium' : 'free';
    const props = { assetId: Number(assetId), surface: 'detail', reason: access };
    trackCommerce('download_click', props);
    trackCommerce('login_required', props);
    setModalKind('not-auth');
    setModalOpen(true);
  }, [hydrated, pathname, token, assetId, isAdult, isPremium, promo.active]);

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

  const handleDownload = async (source = 'click') => {
    if (!assetId || pending.current) return;
    // El callback de alta puede ejecutarse antes del siguiente render de React.
    const session = useStore.getState();
    const requestToken = session.token;
    const controller = new AbortController();
    pending.current = controller;
    const access = isPremium && !promo.active ? 'premium' : 'free';
    if (requestToken) setDownloading(true);

    try {
      const result = await startAssetDownload({
        assetId, isPremium, access, hasSession: Boolean(requestToken), signal, sendGTMEvent,
        resume: source !== 'click', afterAuth: source === 'auth',
        request: async () => {
          const response = await http.postData(`/assets/${assetId}/request-download`, getCommerceContext(), {
            timeout: 25000, signal: controller.signal,
          });
          if (controller.signal.aborted || requestToken !== useStore.getState().token) return {};
          return response;
        },
      });
      if (controller.signal.aborted || requestToken !== useStore.getState().token) return;
      setVerification(null);
      if (result === 'opened') {
        scheduleReviewPrompt();
        return;
      }
      if (result === 'login_required') {
        signal('login_required', access);
        setModalKind('not-auth');
        setModalNextReset(null);
      } else {
        signal('download_error', result);
        setModalKind('error');
      }
      setModalOpen(true);
    } catch (err) {
      if (controller.signal.aborted) return;
      const status = err?.response?.status;
      const code = err?.response?.data?.code;
      const currentToken = useStore.getState().token;
      if (currentToken !== requestToken && (currentToken || status !== 401)) return;

      if (requiresVerification(err) && session.userId) {
        // El destino guardado al crear la cuenta ya expiró junto con las 24 h de gracia.
        rememberActivationAsset(session.userId, pathname);
        setVerification({ assetId, userId: session.userId });
        return 'pending';
      }
      if (source === 'verification' && status === 401) return 'session';
      if (source === 'verification' && (!status || status >= 500 || status === 429)) return 'unavailable';
      setVerification(null);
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
      pending.current = null;
      setDownloading(false);
    }
  };

  return (
    <>
      <div className={styles.heroActions}>
        <button
          ref={downloadButton}
          type="button"
          className={`${styles.downloadCta} ${isPremium ? styles.downloadCtaPremium : styles.downloadCtaFree}`}
          onClick={() => handleDownload()}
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

      {verification && verification.assetId === assetId && (verification.userId === userId || !token) && (
        <DownloadVerification
          userId={verification.userId}
          signedOut={!token}
          assetPath={pathname}
          isEn={isEn}
          onCheck={() => handleDownload('verification')}
          onClose={() => setVerification(null)}
        />
      )}

      <DownloadLimitModal
        assetId={assetId}
        assetPath={pathname}
        modelTitle={!isAdult && modelTitle ? modelTitle : (isEn ? 'STL model' : 'Modelo STL')}
        modelImage={!isAdult && /^(?:https:\/\/|\/(?!\/))/i.test(modelImage || '') ? modelImage : null}
        modelSizeBytes={isAdult ? null : modelSizeBytes}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onAuthenticated={() => {
          setModalOpen(false);
          void handleDownload('auth');
        }}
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
