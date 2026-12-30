'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import Dialog from '@mui/material/Dialog';
import CloseRounded from '@mui/icons-material/CloseRounded';
import MarkEmailUnreadOutlined from '@mui/icons-material/MarkEmailUnreadOutlined';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { authHref } from '@/helpers/authReturn.mjs';
import { remainingSeconds, resendForDownload } from '@/helpers/downloadVerification.mjs';
import HttpService from '@/services/HttpService';
import useStore from '@/store/useStore';
import './DownloadVerification.scss';

const http = new HttpService();
const currentUser = () => useStore.getState().userId;

export default function DownloadVerification({ userId, signedOut, assetPath, isEn, onCheck, onClose }) {
  const title = useId();
  const description = useId();
  const lock = useRef(false);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState({});
  const expired = signedOut || feedback.state === 'session';
  const [until, setUntil] = useState(() => Date.now() + remainingSeconds(userId) * 1000);
  const [seconds, setSeconds] = useState(() => remainingSeconds(userId));
  const t = (es, en) => isEn ? en : es;

  useEffect(() => {
    if (document.body.classList.contains('modal-open')) return;
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  useEffect(() => {
    if (until <= Date.now()) {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  async function act(action) {
    if (lock.current || currentUser() !== userId || (action === 'send' && seconds)) return;
    lock.current = true;
    setBusy(action);
    setFeedback({});
    try {
      if (action === 'check') {
        // Solo el clic del usuario vuelve a pedir el enlace del modelo.
        const state = await onCheck();
        if (state) setFeedback({ state });
      } else {
        const result = await resendForDownload({ http, userId, currentUser, isEn });
        if (result.state === 'session' && currentUser() === userId) useStore.getState().logout();
        if (result.seconds) {
          setSeconds(result.seconds);
          setUntil(Date.now() + result.seconds * 1000);
        }
        setFeedback(result);
      }
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  const message = {
    sent: t(`Enviamos un enlace a ${feedback.address}. Usa el correo más reciente y revisa la carpeta de spam.`,
      `We sent a link to ${feedback.address}. Use the latest email and check your spam folder.`),
    wait: t('Espera un momento antes de pedir otro enlace.', 'Wait a moment before requesting another link.'),
    check: t('Si ya activaste tu cuenta, pulsa «Ya verifiqué mi correo».', 'If you activated your account, select “I verified my email”.'),
    failed: t('No pudimos reenviar el correo. Inténtalo de nuevo.', 'We couldn’t resend the email. Please try again.'),
    pending: t('Tu correo sigue pendiente de verificación. Abre el enlace del último correo y vuelve aquí.',
      'Your email is still unverified. Open the link in the latest email, then come back here.'),
    unavailable: t('No pudimos comprobarlo. Vuelve a intentarlo en unos minutos.', 'We couldn’t check your account. Try again in a few minutes.'),
  }[feedback.state];

  return (
    <Dialog open className="download-verification" maxWidth={false} onClose={busy ? undefined : onClose}
      aria-labelledby={title} aria-describedby={description}>
      <button type="button" className="dv-close" aria-label={t('Cerrar', 'Close')} onClick={onClose} disabled={!!busy}>
        <CloseRounded />
      </button>
      <span className="dv-icon"><MarkEmailUnreadOutlined fontSize="large" /></span>
      <h2 id={title}>{expired
        ? t('Tu sesión venció', 'Your session expired')
        : t('Verifica tu correo para continuar', 'Verify your email to continue')}</h2>
      <p id={description}>{expired ? t(
        'Inicia sesión de nuevo para volver a este modelo y retomar la descarga.',
        'Sign in again to return to this model and resume your download.'
      ) : t(
        'Ya pasaron 24 horas desde tu registro. Abre el enlace que te enviamos por correo y vuelve aquí para retomar la descarga.',
        'It’s been 24 hours since you signed up. Open the link we emailed you, then come back here to resume this download.'
      )}</p>
      <div role="status" aria-live="polite">
        {!expired && message && <p className="dv-feedback" data-state={feedback.state}>{message}</p>}
      </div>
      {expired ? (
        <Link className="dv-main" href={authHref(isEn ? '/en/login' : '/login', assetPath)}>
          {t('Iniciar sesión', 'Sign in')}<ArrowForwardRounded />
        </Link>
      ) : <>
        <button type="button" className="dv-main" disabled={!!busy} onClick={() => act('check')}>
          {busy === 'check' ? t('Comprobando…', 'Checking…') : t('Ya verifiqué mi correo', 'I verified my email')}
          <ArrowForwardRounded />
        </button>
        <button type="button" className="dv-send" disabled={!!busy || seconds > 0} onClick={() => act('send')}>
          {busy === 'send' ? t('Enviando…', 'Sending…') : seconds > 0
            ? t(`Reenviar en ${seconds} s`, `Resend in ${seconds}s`)
            : t('Reenviar correo de verificación', 'Resend verification email')}
        </button>
      </>}
    </Dialog>
  );
}
