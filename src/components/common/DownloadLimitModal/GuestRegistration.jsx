'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import Dialog from '@mui/material/Dialog';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import ViewInArRounded from '@mui/icons-material/ViewInArRounded';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import GoogleMark from '@/components/common/GoogleMark';
import useRegistration from '@/hooks/useRegistration';
import './GuestRegistration.scss';

export default function GuestRegistration({ assetPath, modelTitle, modelImage, isEn, onClose, onAuthenticated, exposureRef }) {
  const titleId = useId();
  const descriptionId = useId();
  const passwordId = useId();
  const giftFeedbackId = useId();
  const [imageFailed, setImageFailed] = useState(false);
  const {
    mode, switchMode, busy, loading, resending, error, notice, showResend, resend,
    startGoogle, showGoogle, googleBusy, googleError, startEmailRegistration, handleSubmit,
    email, setEmail, password, setPassword, showPassword, setShowPassword,
    giftCode, setGiftCode, giftCodeStatus, giftCodeMsg, giftPanel,
  } = useRegistration({ returnTo: assetPath, isEn, onAuthenticated });
  const registering = mode === 'register';
  const recovering = mode === 'recover';
  const { title, submitLabel, busyLabel, prompt, switchLabel } = {
    register: {
      title: isEn ? 'Create your free account' : 'Crea tu cuenta gratis',
      submitLabel: isEn ? 'Sign up with email' : 'Registrarme con correo',
      busyLabel: isEn ? 'Registering…' : 'Registrando…',
      prompt: isEn ? 'Already have an account? ' : '¿Ya tienes cuenta? ',
      switchLabel: isEn ? 'Sign in' : 'Inicia sesión',
    },
    login: {
      title: isEn ? 'Sign in' : 'Inicia sesión',
      submitLabel: isEn ? 'Log In' : 'Acceder',
      busyLabel: isEn ? 'Logging in…' : 'Accediendo…',
      prompt: isEn ? "Don't have an account? " : '¿No tienes cuenta? ',
      switchLabel: isEn ? 'Sign Up' : 'Regístrate',
    },
    recover: {
      title: isEn ? 'Forgot your password?' : '¿Olvidaste tu contraseña?',
      submitLabel: isEn ? 'Send reset link' : 'Enviar enlace',
      busyLabel: isEn ? 'Sending…' : 'Enviando…',
      switchLabel: isEn ? 'Back to login' : 'Volver a iniciar sesión',
    },
  }[mode];

  return (
    <Dialog
      open
      className="guest-registration"
      aria-labelledby={titleId}
      aria-describedby={registering ? descriptionId : undefined}
      onClose={onClose}
      maxWidth={false}
    >
      <div className="guest-registration__model">
        <div className="guest-registration__cover" aria-hidden="true">
          {modelImage && !imageFailed ? (
            <Image src={modelImage} alt="" fill sizes="(max-width: 1280px) 100vw, 1280px"
              onError={() => setImageFailed(true)} />
          ) : <ViewInArRounded fontSize="large" />}
        </div>
        <div className="guest-registration__selection">
          <span>{isEn ? 'Selected model' : 'Modelo seleccionado'}</span>
          <strong>{modelTitle}</strong>
        </div>
        <button type="button" className="guest-registration__close" onClick={onClose}
          aria-label={isEn ? 'Close' : 'Cerrar'}>
          <CloseRounded />
        </button>
      </div>
      <div className="guest-registration__body">
        <h2 ref={exposureRef} id={titleId} aria-live="polite">{title}</h2>
        {registering && (
          <p id={descriptionId}>
            {isEn
              ? 'Save your favorites and pick up right here after you sign up.'
              : 'Guarda tus favoritos y vuelve a este modelo al terminar el registro.'}
          </p>
        )}
        <form className="guest-registration__actions" onSubmit={handleSubmit} onInput={startEmailRegistration}
          aria-labelledby={titleId} aria-busy={busy}>
          {showGoogle && !recovering && (
            <button type="button" className="guest-registration__google" disabled={busy} onClick={startGoogle}>
              <GoogleMark />
              {googleBusy ? (isEn ? 'Connecting…' : 'Conectando…')
                : (isEn ? 'Continue with Google' : 'Continuar con Google')}
            </button>
          )}
          <label className="guest-registration__field">
            {isEn ? 'Email' : 'Correo electrónico'}
            <input type="email" name="email" autoComplete={mode === 'login' ? 'username' : 'email'}
              required disabled={busy} value={email} onChange={e => setEmail(e.target.value)}
              placeholder={isEn ? 'youremail@example.com' : 'tucorreo@ejemplo.com'} />
          </label>
          {!recovering && (
            <div className="guest-registration__field">
              <label htmlFor={passwordId}>{isEn ? 'Password' : 'Contraseña'}</label>
              <div className="guest-registration__password">
                <input id={passwordId} name="password" type={showPassword ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  required disabled={busy} value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••" />
                <button type="button" disabled={busy} onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? (isEn ? 'Hide password' : 'Ocultar contraseña')
                    : (isEn ? 'Show password' : 'Mostrar contraseña')}>
                  {showPassword ? <VisibilityOffOutlined fontSize="small" /> : <VisibilityOutlined fontSize="small" />}
                </button>
              </div>
            </div>
          )}
          {registering && (
            <details ref={giftPanel} className="guest-registration__gift">
              <summary>{isEn ? 'I have a gift code' : 'Tengo un código de regalo'}</summary>
              <input type="text" autoComplete="off" maxLength={30} disabled={busy}
                aria-label={isEn ? 'Gift code' : 'Código de regalo'}
                aria-invalid={giftCodeStatus === 'invalid'} aria-describedby={giftFeedbackId}
                value={giftCode} onChange={e => setGiftCode(e.target.value.toUpperCase())} />
              <span id={giftFeedbackId} role="status" className={giftCodeStatus === 'invalid' ? 'guest-registration__error' : undefined}>
                {giftCodeStatus === 'checking' ? (isEn ? 'Checking…' : 'Comprobando…') : giftCodeMsg}
              </span>
            </details>
          )}
          {mode === 'login' && (
            <button className="guest-registration__forgot" type="button" disabled={busy} onClick={() => switchMode('recover')}>
              {isEn ? 'Forgot your password?' : '¿Olvidaste tu contraseña?'}
            </button>
          )}
          {(error || googleError) && <p className="guest-registration__error" role="alert">{error || googleError}</p>}
          {notice && <p className="guest-registration__notice" role="status">{notice}</p>}
          {(showResend || resending) && (
            <button type="button" className="guest-registration__resend" disabled={busy} onClick={resend}>
              {resending ? (isEn ? 'Sending…' : 'Enviando…')
                : (isEn ? 'Resend Activation Email' : 'Reenviar correo de activación')}
            </button>
          )}
          <button type="submit" className="guest-registration__email"
            disabled={busy || (registering && giftCodeStatus === 'checking')}>
            {registering && <MailOutlineRounded fontSize="small" />}
            {loading && !resending ? busyLabel : submitLabel}
          </button>
        </form>
        <p className="guest-registration__login">
          {prompt}
          <button type="button" disabled={busy} onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}>
            {switchLabel}
          </button>
        </p>
      </div>
      <button type="button" className="guest-registration__back" onClick={onClose}>
        <ArrowBackRounded fontSize="small" />
        {isEn ? 'Back to model' : 'Volver al modelo'}
      </button>
    </Dialog>
  );
}
