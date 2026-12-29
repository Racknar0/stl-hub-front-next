'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import HttpService from '../../../services/HttpService';
import { timerAlert } from '../../../helpers/alerts';
import useStore from '../../../store/useStore';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import SimplyModal from '@/components/common/SimplyModal/SimplyModal';
import RegistrationWelcome from '@/components/common/RegistrationWelcome/RegistrationWelcome';
import Button from '@/components/layout/Buttons/Button';
import { useGoogleLogin } from '@react-oauth/google';
import { getTrackingFromMiddlewareCookie } from '@/helpers/attributionCookie';
import { getCommerceContext, trackCommerce } from '@/helpers/commerce';
import { sendGTMEvent } from '@next/third-parties/google';
import useResolvedLanguage from '../../../hooks/useResolvedLanguage';

const Login = () => {

    const login = useStore((state) => state.login);
    const setLanguage = useStore((s) => s.setLanguage);
    const httpService = useMemo(() => new HttpService(), []);
    const router = useRouter();
    const token = useStore((state) => state.token);
    const resolvedLanguage = useResolvedLanguage();
    const isEn = resolvedLanguage === 'en';
    const homeHref = isEn ? '/en' : '/';
    const loginHref = isEn ? '/en/login' : '/login';
    const registerHref = isEn ? '/en/register' : '/register';
    const subscribeHref = isEn ? '/en/suscripcion' : '/suscripcion';
    const forgotPasswordHref = isEn ? '/en/forgot-password' : '/forgot-password';

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showGoogleLogin, setShowGoogleLogin] = useState(true);
    const [showWelcome, setShowWelcome] = useState(false);
    const [showResend, setShowResend] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);
    const shouldLeaveLogin = Boolean(token) && !loading && !showWelcome;

    // tomar los pathparameters
    const searchParams =
        typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
            : null;
    const resetToken = searchParams ? searchParams.get('reset') : null;
    const returnTo = searchParams ? searchParams.get('returnTo') : null;
    const targetRedirect = returnTo || homeHref;
    const [resetStatus, setResetStatus] = useState(null); // null | 'success' | 'error'
    const [resetMessage, setResetMessage] = useState('');
    const [showResetModal, setShowResetModal] = useState(false);
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [resetLoading, setResetLoading] = useState(false);

    // Restaurar función handleLogin
    const handleLogin = async (data) => {
        setLoading(true);
        try {
            const response = await httpService.postData('/auth/login', data);
            if (response.status === 200) {
                const token = response.data.token;
                // Esperar a que el store procese el login (guarda token y decodifica payload)
                await login(token);

                // Intentar obtener el perfil del usuario y setear idioma
                try {
                    console.log('Language updated on server');
                    const profileRes = await httpService.getData('/me/profile');
                    console.log('FprofileResprofileResprofileResprofileRese:', profileRes);
                    const userLang = profileRes?.data?.language || 'es';
                    console.log('Fetched profile after login, language:', userLang);
                    setLanguage(userLang);
                } catch (errProfile) {
                    console.error('Error fetching profile after login', errProfile);
                }

                timerAlert('success', response.data.message);
                router.push(targetRedirect);
            } else {
                setPassword('');
                const errMsg = response.data?.message || '';
                const isGracePeriodError = errMsg.includes('grace period') || errMsg.includes('período de gracia');
                if (isGracePeriodError) {
                    setShowResend(true);
                }
                await timerAlert(
                    isEn ? 'Login error' : 'Error de inicio',
                    errMsg || (isEn ? 'Login failed.' : 'Error al iniciar sesión.'),
                    4000
                );
            }
        } catch (err) {
            setPassword('');
            const errMsg = err?.response?.data?.message || '';
            const isGracePeriodError = errMsg.includes('grace period') || errMsg.includes('período de gracia');
            if (isGracePeriodError) {
                setShowResend(true);
            }
            await timerAlert(
                isEn ? 'Login error' : 'Error de inicio',
                errMsg || (isEn ? 'Login failed.' : 'Error al iniciar sesión.'),
                4000
            );
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = useGoogleLogin({
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            try {
                const eventId = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
                const response = await httpService.postData('/auth/google', {
                    ...getCommerceContext(),
                    tracking: getTrackingFromMiddlewareCookie('first'),
                    eventId,
                    token: tokenResponse.access_token,
                    language: isEn ? 'en' : 'es'
                });
                if (response.status === 200) {
                    const jwtToken = response.data.token;
                    await login(jwtToken);
                    try {
                        const profileRes = await httpService.getData('/me/profile');
                        const userLang = profileRes?.data?.language || 'es';
                        setLanguage(userLang);
                    } catch (e) {}

                    if (response.data.isNewUser) {
                        trackCommerce('registration_completed', { surface: 'login', reason: 'google' });
                        try {
                            sendGTMEvent({ event: 'sign_up', method: 'google', event_id: eventId });
                            sendGTMEvent({ event: 'CompleteRegistration', method: 'google', event_id: eventId });
                        } catch {}
                        setShowWelcome(true);
                        return;
                    }

                    timerAlert('success', response.data.message);
                    router.push(targetRedirect);
                }
            } catch (error) {
                console.error('Google login error', error);
                timerAlert('error', error.response?.data?.message || (isEn ? 'Google login failed' : 'Error con Google'));
            } finally {
                setLoading(false);
            }
        },
        onError: () => {
            timerAlert('error', isEn ? 'Google login failed' : 'Error al iniciar con Google');
        }
    });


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

    useEffect(() => {
        if (shouldLeaveLogin) {
            router.push(targetRedirect);
        }
    }, [shouldLeaveLogin, router, targetRedirect]);

    // guard para evitar dobles llamadas (StrictMode y re-renders)
    const resetTokenRef = useRef(null); // guarda el último token procesado

    // Efecto para resetear contraseña si hay token en query param
    useEffect(() => {
        if (!resetToken) return;
        // evitar dobles llamadas
        if (resetTokenRef.current === resetToken) return;
        resetTokenRef.current = resetToken; // marcar como procesado
        setShowResetModal(true);
        setResetStatus(null);
        setResetMessage('');
        setNewPassword('');
        setConfirmNewPassword('');
    }, [resetToken, isEn]);

    // Función para enviar nueva contraseña
    const handleResetPassword = async (e) => {
        e.preventDefault();
        setResetStatus(null);
        setResetMessage('');
        if (!newPassword || !confirmNewPassword) {
            setResetStatus('error');
            setResetMessage(
                isEn
                    ? 'Please fill in both fields.'
                    : 'Por favor completa ambos campos.'
            );
            return;
        }
        if (newPassword !== confirmNewPassword) {
            setResetStatus('error');
            setResetMessage(
                isEn
                    ? 'Passwords do not match.'
                    : 'Las contraseñas no coinciden.'
            );
            return;
        }
        setResetLoading(true);
        try {
            const response = await httpService.postData(
                '/auth/reset-password',
                {
                    token: resetToken,
                    password: newPassword,
                    language: isEn ? 'en' : 'es',
                }
            );
            if (response.status === 200) {
                setResetStatus('success');
                setResetMessage( response.data?.message || (isEn ? 'Password reset successfully.' : 'Contraseña restablecida correctamente.') );
            } else {
                setResetStatus('error');
                setResetMessage( response.data?.message || (isEn ? 'Error resetting password.' : 'Error al restablecer la contraseña.') );
            }
        } catch (err) {
            setResetStatus('error');
            setResetMessage(
                err?.response?.data?.message ||
                    (isEn
                        ? 'Error resetting password.'
                        : 'Error al restablecer la contraseña.')
            );
        } finally {
            setResetLoading(false);
        }
    };

    const handleResendActivation = async () => {
        if (!username) return;
        setResendLoading(true);
        try {
            const response = await httpService.postData('/auth/resend-activation', {
                email: username,
                language: isEn ? 'en' : 'es'
            });
            if (response.status === 200) {
                timerAlert('success', response.data.message);
                setShowResend(false);
            } else {
                timerAlert('error', response.data.message);
            }
        } catch (err) {
            timerAlert('error', err?.response?.data?.message || (isEn ? 'Failed to resend.' : 'Error al reenviar.'));
        } finally {
            setResendLoading(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const data = {
            email: username,
            password,
            language: isEn ? 'en' : 'es',
        };
        handleLogin(data);
    };

    if (shouldLeaveLogin) return null;

    return (
        <>
            <section className="login-page">
                <div className="container-narrow">
                    <div className="login-wrap">
                        <div className="login-brand">
                            <img src="/nuevo_horizontal.png" alt="STL HUB" />
                        </div>
                        <div className="login-card">
                            <h2 className="login-title">
                                {isEn ? 'User Login' : 'Inicio de sesión'}
                            </h2>

                            {showGoogleLogin && (
                                <>
                                    <button
                                        type="button"
                                        className="login-social-btn"
                                        onClick={() => handleGoogleLogin()}
                                    >
                                        <svg viewBox="0 0 48 48">
                                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"></path>
                                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                                            <path fill="none" d="M0 0h48v48H0z"></path>
                                        </svg>
                                        {isEn ? 'Continue with Google' : 'Continuar con Google'}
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
                                        ? 'Note: Google login is not supported inside social media browsers. Please log in with your email and password below.'
                                        : 'Nota: El inicio de sesión con Google no está disponible dentro del navegador de redes sociales. Por favor, accede con tu correo y contraseña abajo.'}
                                </div>
                            )}

                            <form
                                onSubmit={handleSubmit}
                                className="login-form"
                                aria-label="Formulario de inicio de sesión"
                            >
                                <label className="login-field">
                                    <span className="label">
                                        {isEn ? 'Email' : 'Correo electrónico'}
                                    </span>
                                    <input
                                        type="email"
                                        id="username"
                                        value={username}
                                        onChange={(e) =>
                                            setUsername(e.target.value)
                                        }
                                        required
                                        placeholder={`${
                                            isEn
                                                ? 'youremail@example.com'
                                                : 'tucorreo@ejemplo.com'
                                        }`}
                                    />
                                </label>
                                <label className="login-field password-field">
                                    <span className="label">Password</span>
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
                                        />
                                        <button
                                            type="button"
                                            className="pass-toggle"
                                            aria-label={
                                                showPassword
                                                    ? 'Ocultar contraseña'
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
                                <button
                                    type="submit"
                                    className="login-submit"
                                    disabled={loading}
                                >
                                    {loading
                                        ? isEn
                                            ? 'Logging in…'
                                            : 'Accediendo…'
                                        : isEn
                                        ? 'Log In'
                                        : 'Acceder'}
                                </button>
                            </form>
                            {showResend && (
                                <div className="resend-activation-container" style={{
                                    marginTop: '15px',
                                    padding: '12px',
                                    borderRadius: '8px',
                                    background: 'rgba(231, 76, 60, 0.1)',
                                    border: '1px solid rgba(231, 76, 60, 0.2)',
                                    textAlign: 'center',
                                    marginBottom: '15px'
                                }}>
                                    <p style={{ fontSize: '0.85rem', color: '#e74c3c', marginBottom: '8px', lineHeight: '1.4' }}>
                                        {isEn 
                                            ? 'Did not receive the activation email or did it expire?' 
                                            : '¿No recibiste el correo de activación o ya expiró?'}
                                    </p>
                                    <button
                                        type="button"
                                        disabled={resendLoading}
                                        onClick={handleResendActivation}
                                        style={{
                                            background: '#e74c3c',
                                            color: '#fff',
                                            border: 'none',
                                            padding: '6px 12px',
                                            borderRadius: '4px',
                                            fontSize: '0.85rem',
                                            cursor: 'pointer',
                                            fontWeight: '600',
                                            transition: 'opacity 0.2s'
                                        }}
                                        onMouseOver={(e) => e.target.style.opacity = '0.9'}
                                        onMouseOut={(e) => e.target.style.opacity = '1'}
                                    >
                                        {resendLoading 
                                            ? (isEn ? 'Sending...' : 'Enviando...') 
                                            : (isEn ? 'Resend Activation Email' : 'Reenviar Correo de Activación')}
                                    </button>
                                </div>
                            )}
                            <p className="login-help">
                                {isEn
                                    ? "Don't have an account?"
                                    : '¿No tienes cuenta?'}{' '}
                                <Link
                                    href={registerHref}
                                    className="login-help__link"
                                >
                                    {isEn ? 'Sign Up' : 'Regístrate'}
                                </Link>
                            </p>
                            <p className="login-help">
                                {isEn
                                    ? 'Want to download without limits?'
                                    : '¿Quieres descargar sin limites?'}{' '}
                                <Link
                                    href={subscribeHref}
                                    className="login-help__link"
                                >
                                    {isEn ? 'Subscribe' : 'Suscríbete'}
                                </Link>
                            </p>
                            <div className="login-footer mx-0 mt-3 d-block text-center">
                                <Link
                                    href={forgotPasswordHref}
                                    className="login-help__link"
                                    style={{ fontSize: '0.9rem' }}
                                >
                                    {isEn
                                        ? 'Forgot your password?'
                                        : '¿Olvidaste tu contraseña?'}
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            {showWelcome && <RegistrationWelcome isEn={isEn} />}
            {/* Modal de reseteo de contraseña */}
            <SimplyModal
                open={showResetModal}
                onClose={() => setShowResetModal(false)}
                title={
                    isEn ? 'Reset your password' : 'Restablece tu contraseña'
                }
            >
                <div style={{ minWidth: 280, maxWidth: 340, margin: '0 auto' }}>
                    {resetStatus !== 'success' && (
                        <form
                            onSubmit={handleResetPassword}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 14,
                            }}
                        >
                            <label className="login-field">
                                <span className="label">
                                    {isEn ? 'New password' : 'Nueva contraseña'}
                                </span>
                                <input
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) =>
                                        setNewPassword(e.target.value)
                                    }
                                    required
                                    placeholder={
                                        isEn
                                            ? 'Enter new password'
                                            : 'Ingresa nueva contraseña'
                                    }
                                    autoComplete="new-password"
                                />
                            </label>
                            <label className="login-field">
                                <span className="label">
                                    {isEn
                                        ? 'Confirm password'
                                        : 'Confirmar contraseña'}
                                </span>
                                <input
                                    type="password"
                                    value={confirmNewPassword}
                                    onChange={(e) =>
                                        setConfirmNewPassword(e.target.value)
                                    }
                                    required
                                    placeholder={
                                        isEn
                                            ? 'Repeat new password'
                                            : 'Repite la nueva contraseña'
                                    }
                                    autoComplete="new-password"
                                />
                            </label>
                            {resetStatus === 'error' && (
                                <div
                                    style={{
                                        color: '#e74c3c',
                                        marginBottom: 4,
                                    }}
                                >
                                    {resetMessage}
                                </div>
                            )}
                            <Button
                                type="submit"
                                variant="purple"
                                className="btn-big"
                                disabled={resetLoading}
                            >
                                {resetLoading
                                    ? isEn
                                        ? 'Saving…'
                                        : 'Guardando…'
                                    : isEn
                                    ? 'Save password'
                                    : 'Guardar contraseña'}
                            </Button>
                        </form>
                    )}
                    {resetStatus === 'success' && (
                        <div
                            style={{
                                textAlign: 'center',
                                minHeight: 60,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <span
                                style={{
                                    color: '#27ae60',
                                    fontWeight: 600,
                                    marginBottom: 8,
                                }}
                            >
                                {isEn
                                    ? 'Your password has been reset! You can now log in.'
                                    : '¡Tu contraseña ha sido restablecida! Ya puedes iniciar sesión.'}
                            </span>
                            <Button
                                as="link"
                                href={loginHref}
                                variant="purple"
                                className="btn-big"
                                width={'160px'}
                                styles={{ marginTop: 18 }}
                                onClick={() => setShowResetModal(false)}
                            >
                                {isEn ? 'Go to login' : 'Iniciar sesión'}
                            </Button>
                        </div>
                    )}
                </div>
            </SimplyModal>
        </>
    );
};

export default Login;
