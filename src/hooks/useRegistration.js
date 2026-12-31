'use client';

import { useEffect, useRef, useState } from 'react';
import { sendGTMEvent } from '@next/third-parties/google';
import { getTrackingFromMiddlewareCookie } from '@/helpers/attributionCookie';
import { rememberActivationAsset } from '@/helpers/authReturn.mjs';
import { getConversionContext, trackCommerce } from '@/helpers/commerce';
import HttpService from '@/services/HttpService';
import useStore from '@/store/useStore';
import useGoogleRegistration from './useGoogleRegistration';

const http = new HttpService();

function useGiftCode(isEn, urlCode) {
  const giftPanel = useRef(null);
  const [giftCode, setGiftCode] = useState('');
  const [result, setResult] = useState(null);
  const code = giftCode.trim();

  useEffect(() => {
    if (urlCode) setGiftCode(current => current || urlCode.toUpperCase());
  }, [urlCode]);

  useEffect(() => {
    setResult(null);
    if (!code) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const { data } = await http.getRaw(`/gift-codes/validate?code=${encodeURIComponent(code)}`, {
          signal, timeout: 10000, silent: true,
        });
        if (!signal.aborted) setResult({ code, valid: data?.valid, days: data?.days });
      } catch {
        if (!signal.aborted) setResult({ code, failed: true });
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [code]);

  const checked = result?.code === code;
  const giftCodeStatus = !code ? null : !checked ? 'checking' : result.valid ? 'valid' : 'invalid';
  const giftCodeMsg = !checked ? '' : result.failed
    ? (isEn ? 'Could not validate code' : 'No se pudo validar el código')
    : result.valid
      ? (isEn ? `✓ Valid — ${result.days} premium days` : `✓ Válido — ${result.days} días premium`)
      : (isEn ? 'Invalid or expired code' : 'Código inválido o expirado');

  return { giftPanel, giftCode, setGiftCode, giftCodeStatus, giftCodeMsg };
}

// La página de registro y la ficha comparten la sesión, la atribución y la activación.
export default function useRegistration({ returnTo, isEn, urlCode, surface = 'detail', onAuthenticated }) {
  const [mode, setMode] = useState('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [action, setAction] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const pending = useRef(null);
  const emailStarted = useRef(false);
  const gift = useGiftCode(isEn, urlCode);
  const registering = mode === 'register';
  const language = isEn ? 'en' : 'es';

  useEffect(() => () => pending.current?.abort(), []);

  async function authenticate(method, credentials, signal) {
    const google = method === 'google';
    const endpoint = google ? 'google' : mode;
    const eventId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const conversion = google || registering ? {
      ...getConversionContext(returnTo), tracking: getTrackingFromMiddlewareCookie('first'), eventId,
    } : {};
    const { status, data } = await http.postData(`/auth/${endpoint}`, {
      ...conversion, ...credentials, language,
    }, { signal, timeout: 20000, silent: true });
    if (signal.aborted || status !== (endpoint === 'register' ? 201 : 200)) return null;
    if (typeof data?.token !== 'string' || !data.token.trim()) return null;
    await useStore.getState().login(data.token);
    if (useStore.getState().token !== data.token) return null;

    const isNewUser = google ? Boolean(data.isNewUser) : registering;
    const verifyEmail = isNewUser && !google;
    if (verifyEmail) rememberActivationAsset(useStore.getState().userId, returnTo, data.giftRedeemed);
    trackCommerce(isNewUser ? 'registration_completed' : 'login_completed', {
      surface, reason: method, returnTo,
    });
    if (isNewUser) {
      try {
        sendGTMEvent({ event: 'sign_up', method, event_id: eventId });
        sendGTMEvent({ event: 'CompleteRegistration', method, event_id: eventId });
      } catch { /* La sesión ya está iniciada aunque GTM no responda. */ }
    }
    try {
      const profile = await http.getRaw('/me/profile', { timeout: 3500, silent: true, signal });
      if (!signal.aborted && useStore.getState().token === data.token) {
        useStore.getState().setLanguage(profile.data?.language || 'es');
      }
    } catch { /* Si el perfil no está disponible se conserva el idioma actual. */ }
    if (signal.aborted || useStore.getState().token !== data.token) return null;
    return { isNewUser, verifyEmail, giftDays: data.giftRedeemed ? data.giftDays : undefined, message: data.message };
  }

  const google = useGoogleRegistration({ returnTo, isEn, surface, registering, authenticate, onAuthenticated });
  const busy = Boolean(action) || google.busy;

  function clearFeedback() {
    if (feedback) setFeedback(null);
    if (google.error) google.clearError();
  }

  function switchMode(nextMode) {
    if (busy) return;
    clearFeedback();
    setPassword('');
    setShowPassword(false);
    setMode(nextMode);
  }

  function startEmailRegistration() {
    clearFeedback();
    if (!registering || emailStarted.current) return;
    emailStarted.current = true;
    trackCommerce('registration_started', { surface, reason: 'email', returnTo });
  }

  async function submit(task) {
    if (busy || pending.current) return;
    startEmailRegistration();
    const sending = task === 'recover' || task === 'resend';
    if (!email.trim() || (!sending && !password)) {
      setFeedback({ error: isEn ? 'Please fill in all fields.' : 'Por favor completa todos los campos.' });
      return;
    }
    if (registering && gift.giftCode.trim() && gift.giftCodeStatus !== 'valid') {
      if (gift.giftPanel.current) gift.giftPanel.current.open = true;
      setFeedback({ error: isEn ? 'Please enter a valid gift code or remove it.' : 'Por favor ingresa un código válido o quítalo.' });
      return;
    }
    const failed = {
      register: isEn ? 'Registration error.' : 'Error en el registro.',
      login: isEn ? 'Login failed.' : 'Error al iniciar sesión.',
      recover: isEn ? 'Error sending email.' : 'Error enviando el correo.',
      resend: isEn ? 'Failed to resend.' : 'Error al reenviar.',
    }[task];
    const attempt = new AbortController();
    pending.current = attempt;
    const { signal } = attempt;
    setAction(task);
    try {
      if (sending) {
        const recover = task === 'recover';
        const { status, data } = await http.postData(recover ? '/auth/forgot-password' : '/auth/resend-activation',
          { email: email.trim(), language }, { signal, silent: true, timeout: 20000 });
        if (signal.aborted) return;
        if (status !== 200) return setFeedback({ error: failed });
        setFeedback({ notice: recover
          ? (isEn ? 'Check your email for password reset instructions.' : 'Revisa tu correo para instrucciones de recuperación.')
          : data?.message || (isEn ? 'Check your inbox to verify your email.' : 'Revisa tu correo para verificar tu cuenta.') });
        return;
      }
      const credentials = { email: email.trim(), password };
      if (registering && gift.giftCode.trim()) credentials.giftCode = gift.giftCode.trim();
      const result = await authenticate('email', credentials, signal);
      if (signal.aborted) return;
      if (!result) return setFeedback({ error: failed });
      onAuthenticated?.(result);
    } catch (err) {
      if (signal.aborted) return;
      if (task === 'login') setPassword('');
      const message = err?.response?.data?.message;
      const error = surface === 'detail' && registering && err?.response?.status === 409 && !isEn
        ? 'Ya existe una cuenta con este correo.'
        : typeof message === 'string' && message ? message : failed;
      const showResend = (task === 'resend' && err?.response?.status !== 400)
        || (task === 'login' && /grace period|período de gracia/i.test(error));
      setFeedback({ error, showResend });
    } finally {
      pending.current = null;
      setAction(null);
    }
  }

  return {
    mode, switchMode, busy, loading: Boolean(action), resending: action === 'resend',
    email, setEmail, password, setPassword, showPassword, setShowPassword, ...gift,
    error: feedback?.error, notice: feedback?.notice, showResend: feedback?.showResend,
    startEmailRegistration, resend: () => submit('resend'),
    handleSubmit: event => { event.preventDefault(); return submit(mode); },
    showGoogle: google.showGoogle, googleBusy: google.busy, googleError: google.error, webView: google.webView,
    startGoogle: () => {
      if (busy || pending.current) return;
      clearFeedback();
      google.startGoogle();
    },
  };
}
