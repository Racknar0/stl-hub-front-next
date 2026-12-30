'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import HttpService from '../../../services/HttpService';
import { timerAlert } from '../../../helpers/alerts';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import useStore from '../../../store/useStore';
import SimplyModal from '@/components/common/SimplyModal/SimplyModal';
import RegistrationWelcome from '@/components/common/RegistrationWelcome/RegistrationWelcome';
import Button from '@/components/layout/Buttons/Button';
import { getTrackingFromMiddlewareCookie } from '../../../helpers/attributionCookie';
import { getConversionContext, trackCommerce } from '@/helpers/commerce';
import { sendGTMEvent } from '@next/third-parties/google';
import { useGoogleLogin } from '@react-oauth/google';
import useResolvedLanguage from '../../../hooks/useResolvedLanguage';
import { authHref, plansReturnTo, registrationReturnTo, rememberActivationAsset, safeReturnTo, takeActivationAsset } from '@/helpers/authReturn.mjs';

const Register = ({ returnTo, urlCode }) => {
    // ⚠️ mantener instancia estable de HttpService
    const httpService = useMemo(() => new HttpService(), []);
    const router = useRouter();
    const resolvedLanguage = useResolvedLanguage();
    const isEn = resolvedLanguage === 'en';
    const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const homeHref = isEn ? '/en' : '/';
    const targetRedirect = safeReturnTo(returnTo) || homeHref;
    const loginHref = authHref(isEn ? '/en/login' : '/login', returnTo);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [welcome, setWelcome] = useState(null);
    const [showGoogleLogin, setShowGoogleLogin] = useState(true);
    const startedMethods = useRef(new Set());
    const startRegistration = (reason) => {
        if (startedMethods.current.has(reason)) return;
        startedMethods.current.add(reason);
        trackCommerce('registration_started', { surface: 'register', reason, returnTo });
    };

    // Gift code
    const [giftCode, setGiftCode] = useState('');
    const [giftCodeStatus, setGiftCodeStatus] = useState(null); // null | 'valid' | 'invalid' | 'checking'
    const [giftCodeDays, setGiftCodeDays] = useState(null);
    const [giftCodeMsg, setGiftCodeMsg] = useState('');
    const giftCodeTimer = useRef(null);
    const giftPanel = useRef(null);

    // Activación automática por token en query param
    const activationToken = searchParams ? searchParams.get('activate') : null;
    const [activationStatus, setActivationStatus] = useState(null); // null | 'success' | 'error'
    const [activationMessage, setActivationMessage] = useState('');
    const [showActivationModal, setShowActivationModal] = useState(false);
    const [activationTarget, setActivationTarget] = useState(null);

    // Scroll to top on mount (multi-stage reset to fight router scroll restoration and browser focus)
    useEffect(() => {
        const resetScroll = () => {
            window.scrollTo(0, 0);
            if (typeof document !== 'undefined') {
                if (document.documentElement) document.documentElement.scrollTop = 0;
                if (document.body) document.body.scrollTop = 0;
            }
        };
        resetScroll();
        const t1 = setTimeout(resetScroll, 50);
        const t2 = setTimeout(resetScroll, 150);
        const t3 = setTimeout(resetScroll, 300);
        const t4 = setTimeout(resetScroll, 600);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            clearTimeout(t3);
            clearTimeout(t4);
        };
    }, []);

    // Auto-fill gift code from URL
    useEffect(() => {
        if (urlCode) setGiftCode(current => current || urlCode.toUpperCase());
    }, [urlCode]);

    // Detección de navegadores internos de redes sociales (WebViews)
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const ua = window.navigator.userAgent || window.navigator.vendor || window.opera || '';
            const isWebView = /TikTok/i.test(ua) || 
                              /musical_ly/i.test(ua) || 
                              /FBAN/i.test(ua) || 
                              /FBAV/i.test(ua) || 
                              /Instagram/i.test(ua) || 
                              /Messenger/i.test(ua);
            if (isWebView) {
                setShowGoogleLogin(false);
            }
        }
    }, []);

    // Validate gift code with debounce
    useEffect(() => {
        if (giftCodeTimer.current) clearTimeout(giftCodeTimer.current);
        const code = giftCode.trim();
        if (!code) {
            setGiftCodeStatus(null);
            setGiftCodeDays(null);
            setGiftCodeMsg('');
            return;
        }
        setGiftCodeStatus('checking');
        giftCodeTimer.current = setTimeout(async () => {
            try {
                const res = await httpService.getData(`/gift-codes/validate?code=${encodeURIComponent(code)}`);
                if (res?.data?.valid) {
                    setGiftCodeStatus('valid');
                    setGiftCodeDays(res.data.days);
                    setGiftCodeMsg(isEn ? `✓ Valid — ${res.data.days} premium days` : `✓ Válido — ${res.data.days} días premium`);
                } else {
                    setGiftCodeStatus('invalid');
                    setGiftCodeDays(null);
                    setGiftCodeMsg(isEn ? 'Invalid or expired code' : 'Código inválido o expirado');
                }
            } catch {
                setGiftCodeStatus('invalid');
                setGiftCodeDays(null);
                setGiftCodeMsg(isEn ? 'Could not validate code' : 'No se pudo validar el código');
            }
        }, 500);
        return () => { if (giftCodeTimer.current) clearTimeout(giftCodeTimer.current); };
    }, [giftCode, isEn, httpService]);

    // guard para evitar dobles llamadas (StrictMode y re-renders)
    const activatedRef = useRef(null); // guarda el último token procesado

    // Función para manejar la activación
    const handleActivation = useCallback(async (token) => {
        setShowActivationModal(true);
        try {
            // Read pending gift code saved during registration
            let pendingCode;
            try { pendingCode = window.localStorage.getItem('pending_gift_code'); } catch {}
            const response = await httpService.postData('/auth/activate', {
                token,
                language: isEn ? 'en' : 'es',
                giftCode: pendingCode || undefined,
            }, { silent: true }); // Un enlace anterior caducado no invalida la sesión de descarga.

            if (response.status === 200) {
                const giftRedeemed = response.data?.giftRedeemed;
                const pending = takeActivationAsset(useStore.getState().userId, giftRedeemed);
                setActivationTarget(registrationReturnTo(returnTo, giftRedeemed) || pending);
                // Clear pending gift code
                try { window.localStorage.removeItem('pending_gift_code'); } catch {}
                const giftMsg = response.data?.giftRedeemed
                    ? (isEn
                        ? ` You received ${response.data.giftDays} days of premium!`
                        : ` ¡Recibiste ${response.data.giftDays} días de premium!`)
                    : '';
                setActivationStatus('success');
                setActivationMessage(
                    (isEn
                        ? 'Your account has been activated! You can now log in.'
                        : '¡Tu cuenta ha sido activada! Ya puedes iniciar sesión.') + giftMsg
                );
            } else {
                setActivationStatus('error');
                setActivationMessage(
                    response.data?.message ||
                        (isEn ? 'Activation error.' : 'Error al activar la cuenta.')
                );
            }
        } catch (err) {
            setActivationStatus('error');
            setActivationMessage(
                err?.response?.data?.message ||
                    (isEn ? 'Activation error.' : 'Error al activar la cuenta.')
            );
        }
    }, [httpService, isEn, returnTo]);

    // Efecto para activar cuenta si hay token en query param
    useEffect(() => {
        if (!activationToken) return;

        // evitar dobles llamadas
        if (activatedRef.current === activationToken) return;

        activatedRef.current = activationToken; // marcar como procesado
        handleActivation(activationToken);
    }, [activationToken, handleActivation]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        startRegistration('email');
        setError('');
        if (!email || !password) {
            setError(
                isEn
                    ? 'Please fill in all fields.'
                    : 'Por favor completa todos los campos.'
            );
            return;
        }

        // Block registration if gift code is filled but invalid
        if (giftCode.trim() && giftCodeStatus !== 'valid') {
            if (giftPanel.current) giftPanel.current.open = true;
            setError(
                isEn
                    ? 'Please enter a valid gift code or remove it.'
                    : 'Por favor ingresa un código válido o quítalo.'
            );
            return;
        }
        setLoading(true);
        try {
            // Generar eventId para deduplicación de TikTok
            const eventId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            const tracking = getTrackingFromMiddlewareCookie('first');
            const data = {
                ...getConversionContext(returnTo),
                email,
                password,
                language: isEn ? 'en' : 'es',
                tracking,
                eventId,
                giftCode: giftCode.trim() || undefined,
            };

            const response = await httpService.postData('/auth/register', data);
            if (response.status === 201) {
                // Auto login:
                const token = response.data.token;
                const giftRedeemed = response.data.giftRedeemed;
                const giftDays = response.data.giftDays;
                
                const loginFn = useStore.getState().login;
                const setLanguage = useStore.getState().setLanguage;
                await loginFn(token);
                rememberActivationAsset(useStore.getState().userId, returnTo, giftRedeemed);
                trackCommerce('registration_completed', { surface: 'register', reason: 'email', returnTo });

                try {
                    const profileRes = await httpService.getData('/me/profile');
                    const userLang = profileRes?.data?.language || 'es';
                    setLanguage(userLang);
                } catch (e) {}

                try {
                    sendGTMEvent({ event: 'sign_up', method: 'email', event_id: eventId });
                    sendGTMEvent({ event: 'CompleteRegistration', method: 'email', event_id: eventId });
                } catch (e) {
                    console.error('GTM sign_up error', e);
                }
                
                setWelcome({ verifyEmail: true, giftDays: giftRedeemed ? giftDays : undefined });
            } else {
                setError(
                    response.data?.message ||
                        (isEn ? 'Registration error.' : 'Error en el registro.')
                );
            }
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    (isEn ? 'Registration error.' : 'Error en el registro.')
            );
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = useGoogleLogin({
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            try {
                // Generar eventId para deduplicación de TikTok
                const eventId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
                const response = await httpService.postData('/auth/google', {
                    ...getConversionContext(returnTo),
                    tracking: getTrackingFromMiddlewareCookie('first'),
                    token: tokenResponse.access_token,
                    language: isEn ? 'en' : 'es',
                    eventId,
                });
                if (response.status === 200) {
                    const loginFn = useStore.getState().login;
                    const setLangFn = useStore.getState().setLanguage;
                    const jwtToken = response.data.token;
                    
                    await loginFn(jwtToken);
                    if (jwtToken && useStore.getState().token === jwtToken) {
                        trackCommerce(response.data.isNewUser ? 'registration_completed' : 'login_completed', {
                            surface: 'register', reason: 'google', returnTo,
                        });
                    }
                    try {
                        const profileRes = await httpService.getData('/me/profile');
                        const userLang = profileRes?.data?.language || 'es';
                        setLangFn(userLang);
                    } catch (e) {}

                    // Disparar evento de GTM solo si es un usuario nuevo
                    if (response.data.isNewUser) {
                        try {
                            sendGTMEvent({ event: 'sign_up', method: 'google', event_id: eventId });
                            sendGTMEvent({ event: 'CompleteRegistration', method: 'google', event_id: eventId });
                        } catch (e) {
                            console.error('GTM sign_up error', e);
                        }
                        setWelcome({ verifyEmail: false });
                        return;
                    }

                    timerAlert('success', response.data.message);
                    router.replace(targetRedirect);
                }
            } catch (error) {
                console.error('Google register error', error);
                timerAlert('error', error.response?.data?.message || (isEn ? 'Google register failed' : 'Error al registrarse con Google'));
            } finally {
                setLoading(false);
            }
        },
        onError: () => {
            timerAlert('error', isEn ? 'Google register failed' : 'Error al registrarse con Google');
        }
    });

    return (
        <>
            <section className="login-page">
                <div className="container-narrow">
                    <div className="login-wrap">
                        <div className="login-card">
                            <h2 className="login-title">
                                {isEn
                                    ? 'Create your account'
                                    : 'Crea tu cuenta'}
                            </h2>

                            {showGoogleLogin && (
                                <>
                                    <button
                                        type="button"
                                        className="login-social-btn"
                                        onClick={() => { startRegistration('google'); handleGoogleLogin(); }}
                                    >
                                        <svg viewBox="0 0 48 48">
                                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"></path>
                                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                                            <path fill="none" d="M0 0h48v48H0z"></path>
                                        </svg>
                                        {isEn ? 'Sign up with Google' : 'Regístrate con Google'}
                                    </button>
                                    
                                    <div className="login-divider">
                                        {isEn ? 'or' : 'o'}
                                    </div>
                                </>
                            )}
                            {!showGoogleLogin && (
                                <div className="form-info" style={{
                                    fontSize: '0.88rem',
                                    color: 'rgba(255, 255, 255, 0.7)',
                                    background: 'rgba(255, 255, 255, 0.05)',
                                    padding: '12px',
                                    borderRadius: '8px',
                                    marginBottom: '20px',
                                    borderLeft: '3px solid #f1c40f',
                                    lineHeight: '1.4'
                                }}>
                                    {isEn 
                                        ? 'Note: Google registration is not supported inside social media browsers. Please sign up with your email and password below.'
                                        : 'Nota: El registro con Google no está disponible dentro del navegador de redes sociales. Por favor, regístrate con correo y contraseña abajo.'}
                                </div>
                            )}

                            <form
                                onSubmit={handleSubmit}
                                onInput={() => startRegistration('email')}
                                className="login-form"
                                aria-label={
                                    isEn
                                        ? 'Registration form'
                                        : 'Formulario de registro'
                                }
                            >
                                <label className="login-field">
                                    <span className="label">
                                        {isEn ? 'Email' : 'Correo electrónico'}
                                    </span>
                                    <input
                                        type="email"
                                        id="email"
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                        required
                                        placeholder={
                                            isEn
                                                ? 'youremail@example.com'
                                                : 'tucorreo@ejemplo.com'
                                        }
                                        autoComplete="email"
                                    />
                                </label>
                                <label className="login-field password-field">
                                    <span className="label">
                                        {isEn ? 'Password' : 'Contraseña'}
                                    </span>
                                    <div className="input-wrap">
                                        <input
                                            type={
                                                showPassword
                                                    ? 'text'
                                                    : 'password'
                                            }
                                            id="password"
                                            value={password}
                                            onChange={(e) =>
                                                setPassword(e.target.value)
                                            }
                                            required
                                            placeholder="••••••••"
                                            autoComplete="new-password"
                                        />
                                        <button
                                            type="button"
                                            className="pass-toggle"
                                            aria-label={
                                                showPassword
                                                    ? isEn
                                                        ? 'Hide password'
                                                        : 'Ocultar contraseña'
                                                    : isEn
                                                    ? 'Show password'
                                                    : 'Mostrar contraseña'
                                            }
                                            onClick={() =>
                                                setShowPassword((v) => !v)
                                            }
                                        >
                                            {showPassword ? (
                                                <svg
                                                    width="20"
                                                    height="20"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    aria-hidden="true"
                                                >
                                                    <path
                                                        d="M3 3l18 18"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                    />
                                                    <path
                                                        d="M10.58 6.14A9.73 9.73 0 0 1 12 6c5.5 0 9.5 6 9.5 6s-.71 1.12-1.98 2.5M6.48 6.5C4.25 8.2 2.5 12 2.5 12s2.2 3.93 5.69 5.41"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                    <path
                                                        d="M15.5 15.5A4 4 0 0 1 8.5 8.5"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                </svg>
                                            ) : (
                                                <svg
                                                    width="20"
                                                    height="20"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    aria-hidden="true"
                                                >
                                                    <path
                                                        d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                    <circle
                                                        cx="12"
                                                        cy="12"
                                                        r="3"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                    />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                </label>

                                <details ref={giftPanel} className="register-gift" open={Boolean(urlCode)}>
                                    <summary>{isEn ? 'I have a gift code' : 'Tengo un código de regalo'}</summary>
                                    <div className="login-field" style={{ position: 'relative' }}>
                                        <input
                                            type="text"
                                            id="giftCode"
                                            aria-label={isEn ? 'Gift code' : 'Código de regalo'}
                                            aria-invalid={giftCodeStatus === 'invalid'}
                                            aria-describedby={giftCodeMsg ? 'gift-feedback' : undefined}
                                            value={giftCode}
                                            onChange={(e) => setGiftCode(e.target.value.toUpperCase())}
                                            placeholder={isEn ? 'e.g. TIKTOK3DIAS' : 'ej. TIKTOK3DIAS'}
                                            autoComplete="off"
                                            maxLength={30}
                                            style={{
                                                paddingRight: 36,
                                                borderColor: giftCodeStatus === 'valid' ? '#22c55e'
                                                    : giftCodeStatus === 'invalid' ? '#ef4444'
                                                    : undefined,
                                            }}
                                        />
                                        {giftCodeStatus === 'valid' && (
                                            <span style={{
                                                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                                color: '#22c55e', fontSize: '1.2rem', fontWeight: 700,
                                            }}>✓</span>
                                        )}
                                        {giftCodeStatus === 'invalid' && (
                                            <span style={{
                                                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                                color: '#ef4444', fontSize: '1.1rem', fontWeight: 700,
                                            }}>✕</span>
                                        )}
                                        {giftCodeStatus === 'checking' && (
                                            <span style={{
                                                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                                color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem',
                                            }}>...</span>
                                        )}
                                    </div>
                                    {giftCodeMsg && (
                                        <span id="gift-feedback" role="status" style={{
                                            fontSize: '0.78rem', marginTop: 2,
                                            color: giftCodeStatus === 'valid' ? '#22c55e' : '#ef4444',
                                        }}>
                                            {giftCodeMsg}
                                        </span>
                                    )}
                                </details>
                                {error && (
                                    <div
                                        className="form-error"
                                        style={{
                                            color: '#e74c3c',
                                            marginBottom: 8,
                                        }}
                                    >
                                        {error}
                                    </div>
                                )}
                                <button
                                    type="submit"
                                    className="login-submit"
                                    disabled={loading}
                                >
                                    {loading
                                        ? isEn
                                            ? 'Registering…'
                                            : 'Registrando…'
                                        : isEn
                                        ? 'Register'
                                        : 'Registrarse'}
                                </button>
                            </form>

                            <p className="login-help">
                                {isEn
                                    ? 'Already have an account?'
                                    : '¿Ya tienes cuenta?'}{' '}
                                <Link
                                    href={loginHref}
                                    className="login-help__link"
                                >
                                    {isEn ? 'Log in' : 'Inicia sesión'}
                                </Link>
                            </p>
                        </div>
                    </div>
                </div>
            </section>
            {welcome && <RegistrationWelcome isEn={isEn} returnTo={returnTo} {...welcome} />}
            <SimplyModal
                open={showActivationModal}
                onClose={() => activationTarget ? router.replace(activationTarget) : setShowActivationModal(false)}
                closeLabel={isEn ? 'Close' : 'Cerrar'}
                title={isEn ? 'Account Activation' : 'Activación de cuenta'}
            >
                <div
                    style={{
                        minHeight: 60,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    {activationStatus === null && (
                        <span>
                            {isEn
                                ? 'Activating your account...'
                                : 'Activando tu cuenta...'}
                        </span>
                    )}
                    {activationStatus === 'success' && (
                        <>
                            <span style={{ color: '#27ae60', fontWeight: 600 }}>
                                {activationTarget
                                    ? (isEn ? 'Your account has been activated!' : '¡Tu cuenta ha sido activada!')
                                    : (isEn ? 'Your account has been activated! You can now log in.' : '¡Tu cuenta ha sido activada! Ya puedes iniciar sesión.')}
                            </span>
                        </>
                    )}
                    {activationStatus === 'error' && (
                        <span style={{ color: '#e74c3c', fontWeight: 600 }}>
                            {isEn ? 'Activation error.' : 'Error al activar la cuenta.'}
                        </span>
                    )}

                    {/* boton de cerrar */}
                    <Button
                        as="link"
                        href={activationTarget || loginHref}
                        replace
                        variant="purple"
                        className="btn-big"
                        width={activationTarget ? 'auto' : '140px'}
                        styles={{ marginTop: 18 }}
                    >
                        {plansReturnTo(activationTarget)
                            ? (isEn ? 'Continue with my plan' : 'Continuar con mi plan')
                            : activationTarget ? (isEn ? 'Back to model' : 'Volver al modelo') : (isEn ? 'Close' : 'Cerrar')}
                    </Button>
                </div>
            </SimplyModal>
        </>
    );
};

export default Register;
