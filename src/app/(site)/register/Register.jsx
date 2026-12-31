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
import useRegistration from '@/hooks/useRegistration';
import GoogleMark from '@/components/common/GoogleMark';
import useResolvedLanguage from '../../../hooks/useResolvedLanguage';
import { authHref, plansReturnTo, registrationReturnTo, safeReturnTo, takeActivationAsset } from '@/helpers/authReturn.mjs';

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

    const [welcome, setWelcome] = useState(null);
    const {
        email, setEmail, password, setPassword, showPassword, setShowPassword, loading, error,
        startGoogle, showGoogle, googleBusy, googleError, webView, startEmailRegistration, handleSubmit,
        giftCode, setGiftCode, giftCodeStatus, giftCodeMsg, giftPanel,
    } = useRegistration({
        returnTo, isEn, urlCode, surface: 'register',
        onAuthenticated: ({ isNewUser, message, verifyEmail, giftDays }) => {
            if (isNewUser) {
                setWelcome({ verifyEmail, giftDays });
                return;
            }
            timerAlert('success', message);
            router.replace(targetRedirect);
        },
    });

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

                            {showGoogle && (
                                <>
                                    <button
                                        type="button"
                                        className="login-social-btn"
                                        disabled={loading || googleBusy}
                                        onClick={startGoogle}
                                    >
                                        <GoogleMark />
                                        {googleBusy ? (isEn ? 'Connecting…' : 'Conectando…')
                                            : (isEn ? 'Sign up with Google' : 'Regístrate con Google')}
                                    </button>
                                    {googleError && <p role="alert" className="form-error">{googleError}</p>}
                                    
                                    <div className="login-divider">
                                        {isEn ? 'or' : 'o'}
                                    </div>
                                </>
                            )}
                            {webView && (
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
                                onInput={startEmailRegistration}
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
                                    disabled={loading || googleBusy}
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
