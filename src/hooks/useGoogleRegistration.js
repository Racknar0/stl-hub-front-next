'use client';

import { useEffect, useRef, useState } from 'react';
import { useGoogleLogin, useGoogleOAuth } from '@react-oauth/google';
import { sendGTMEvent } from '@next/third-parties/google';
import useStore from '@/store/useStore';
import HttpService from '@/services/HttpService';
import { getTrackingFromMiddlewareCookie } from '@/helpers/attributionCookie';
import { getConversionContext, trackCommerce } from '@/helpers/commerce';

const http = new HttpService();

// La página y la ficha comparten el acceso. Cada una decide qué mostrar al terminar.
export default function useGoogleRegistration({ returnTo, isEn, onAuthenticated, surface = 'detail' }) {
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const [webView, setWebView] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(null);
  const started = useRef(false);
  const showGoogle = Boolean(clientId) && !webView;
  const unavailable = isEn
    ? 'Google is unavailable. Try again or sign up with email.'
    : 'Google no está disponible. Inténtalo de nuevo o regístrate con correo.';
  const failed = isEn
    ? 'Google sign-in failed. Please try again.'
    : 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.';

  useEffect(() => {
    const ua = navigator.userAgent || navigator.vendor || window.opera || '';
    setWebView(/TikTok|musical_ly|FBAN|FBAV|Instagram|Messenger/i.test(ua));
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, []);

  function finish(message = '') {
    if (!pending.current) return;
    pending.current = null;
    setBusy(false);
    setError(message);
  }

  const login = useGoogleLogin({
    onSuccess: async response => {
      const attempt = pending.current;
      if (!attempt) return;
      if (!response?.access_token) return finish(failed);
      try {
        const eventId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        const { status, data } = await http.postData('/auth/google', {
          ...getConversionContext(returnTo),
          tracking: getTrackingFromMiddlewareCookie('first'),
          token: response.access_token,
          language: isEn ? 'en' : 'es',
          eventId,
        }, { signal: attempt.signal, timeout: 20000, silent: true });
        if (attempt.signal.aborted) return;
        if (status !== 200 || !data?.token) return finish(failed);
        await useStore.getState().login(data.token);
        if (useStore.getState().token !== data.token) return finish(failed);
        const isNewUser = Boolean(data.isNewUser);
        trackCommerce(isNewUser ? 'registration_completed' : 'login_completed', {
          surface, reason: 'google', returnTo,
        });
        if (isNewUser) {
          try {
            sendGTMEvent({ event: 'sign_up', method: 'google', event_id: eventId });
            sendGTMEvent({ event: 'CompleteRegistration', method: 'google', event_id: eventId });
          } catch { /* La sesión ya está iniciada aunque GTM no responda. */ }
        }
        try {
          const profile = await http.getRaw('/me/profile', { timeout: 3500, silent: true, signal: attempt.signal });
          if (!attempt.signal.aborted && useStore.getState().token === data.token) {
            useStore.getState().setLanguage(profile.data?.language || 'es');
          }
        } catch { /* Si el perfil no está disponible se conserva el idioma actual. */ }
        if (attempt.signal.aborted) return;
        if (useStore.getState().token !== data.token) return finish(failed);
        finish();
        onAuthenticated?.({ isNewUser, message: data.message });
      } catch {
        if (!attempt.signal.aborted) finish(failed);
      }
    },
    onError: response => finish(response?.error === 'access_denied' ? '' : failed),
    onNonOAuthError: response => finish(response?.type === 'popup_closed' ? '' : unavailable),
  });

  function startGoogle() {
    if (!showGoogle || pending.current) return;
    if (!scriptLoadedSuccessfully || !window.google?.accounts?.oauth2?.initTokenClient) {
      setError(unavailable);
      return;
    }
    setError('');
    pending.current = new AbortController();
    setBusy(true);
    if (!started.current) {
      started.current = true;
      trackCommerce('registration_started', { surface, reason: 'google', returnTo });
    }
    try { login(); } catch { finish(unavailable); }
  }

  return { startGoogle, showGoogle, busy, error, webView };
}
