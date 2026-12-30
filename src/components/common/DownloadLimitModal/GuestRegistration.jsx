'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Dialog from '@mui/material/Dialog';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import ViewInArRounded from '@mui/icons-material/ViewInArRounded';
import GoogleMark from '@/components/common/GoogleMark';
import useGoogleRegistration from '@/hooks/useGoogleRegistration';
import { authHref } from '@/helpers/authReturn.mjs';
import './GuestRegistration.scss';

export default function GuestRegistration({ assetPath, modelTitle, modelImage, isEn, onClose, exposureRef }) {
  const titleId = useId();
  const descriptionId = useId();
  const [imageFailed, setImageFailed] = useState(false);
  const { startGoogle, showGoogle, busy, error } = useGoogleRegistration({
    returnTo: assetPath,
    isEn,
    onAuthenticated: () => onClose(),
  });
  const register = authHref(isEn ? '/en/register' : '/register', assetPath);
  const login = authHref(isEn ? '/en/login' : '/login', assetPath);

  return (
    <Dialog
      open
      className="guest-registration"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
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
        <h2 ref={exposureRef} id={titleId}>{isEn ? 'Create your free account' : 'Crea tu cuenta gratis'}</h2>
        <p id={descriptionId}>
          {isEn
            ? 'Save your favorites and pick up right here after you sign up.'
            : 'Guarda tus favoritos y vuelve a este modelo al terminar el registro.'}
        </p>
        <div className="guest-registration__actions" aria-busy={busy}>
          {showGoogle && (
            <button type="button" className="guest-registration__google" disabled={busy} onClick={startGoogle}>
              <GoogleMark />
              {busy ? (isEn ? 'Connecting…' : 'Conectando…')
                : (isEn ? 'Continue with Google' : 'Continuar con Google')}
            </button>
          )}
          <Link className="guest-registration__email" href={register} prefetch={false}>
            <MailOutlineRounded fontSize="small" />
            {isEn ? 'Sign up with email' : 'Registrarme con correo'}
          </Link>
        </div>
        {error && <p className="guest-registration__error" role="alert">{error}</p>}
        <p className="guest-registration__login">
          {isEn ? 'Already have an account? ' : '¿Ya tienes cuenta? '}
          <Link href={login} prefetch={false}>{isEn ? 'Sign in' : 'Inicia sesión'}</Link>
        </p>
      </div>
      <button type="button" className="guest-registration__back" onClick={onClose}>
        <ArrowBackRounded fontSize="small" />
        {isEn ? 'Back to model' : 'Volver al modelo'}
      </button>
    </Dialog>
  );
}
