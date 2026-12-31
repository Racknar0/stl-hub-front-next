'use client';

import { useEffect, useRef, useState } from 'react';
import { useGoogleLogin, useGoogleOAuth } from '@react-oauth/google';
import { trackCommerce } from '@/helpers/commerce';

export default function useGoogleRegistration({ returnTo, isEn, surface, registering, authenticate, onAuthenticated }) {
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const [webView, setWebView] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(null);
  const started = useRef(false);
  const showGoogle = Boolean(clientId) && !webView;
  const unavailable = registering
    ? (isEn ? 'Google is unavailable. Try again or sign up with email.'
      : 'Google no está disponible. Inténtalo de nuevo o regístrate con correo.')
    : (isEn ? 'Google is unavailable. Try again or sign in with email.'
      : 'Google no está disponible. Inténtalo de nuevo o inicia sesión con correo.');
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
        const result = await authenticate('google', { token: response.access_token }, attempt.signal);
        if (attempt.signal.aborted) return;
        if (!result) return finish(failed);
        finish();
        onAuthenticated?.(result);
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
    if (registering && !started.current) {
      started.current = true;
      trackCommerce('registration_started', { surface, reason: 'google', returnTo });
    }
    try { login(); } catch { finish(unavailable); }
  }

  return { startGoogle, showGoogle, busy, error, webView, clearError: () => setError('') };
}
