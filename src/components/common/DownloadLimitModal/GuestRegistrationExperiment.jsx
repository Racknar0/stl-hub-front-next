'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@mui/material/Modal';
import { getCommerceContext, trackCommerce } from '@/helpers/commerce';
import { authHref } from '@/helpers/authReturn.mjs';
import { guestRegistrationExposure, guestRegistrationVariant } from '@/helpers/guestRegistrationExperiment.mjs';
import Button from '../../layout/Buttons/Button';
import GuestRegistration from './GuestRegistration';

export default function GuestRegistrationExperiment({ assetId, assetPath, ...props }) {
  const [variant, setVariant] = useState();
  useEffect(() => {
    setVariant(guestRegistrationVariant(getCommerceContext().anonId));
  }, []);
  const exposureRef = useMemo(
    () => guestRegistrationExposure(variant, assetId, assetPath, trackCommerce),
    [variant, assetId, assetPath],
  );

  // No mostrar una variante fugaz antes de asignar. Sin identidad se muestra B sin medir.
  if (variant === undefined) return null;
  const Registration = variant === 'A' ? GuestRegistrationControl : GuestRegistration;
  return <Registration {...props} assetPath={assetPath} exposureRef={exposureRef} />;
}

// A conserva el texto, los botones y el destino de la versión anterior.
// MUI permite cerrar con Escape, restaura el foco y evita tapar el cierre con la cabecera.
function GuestRegistrationControl({ assetPath, isEn, onClose, exposureRef }) {
  const router = useRouter();
  const titleId = useId();
  const descriptionId = useId();
  const navigate = path => {
    onClose?.();
    router.push(authHref(isEn ? '/en' + path : path, assetPath));
  };

  return (
    <Modal open onClose={onClose} className="dl-limit-modal dl-limit-modal--guest modal fade show">
      <div className="modal-dialog modal-dialog-centered" role="dialog" aria-modal="true"
        aria-labelledby={titleId} aria-describedby={descriptionId}>
        <div className="modal-content dl-limit-modal__content">
          <div className="topbar">
            <span className="brand">STL Hub</span>
            <button type="button" className="btn-close" aria-label={isEn ? 'Close' : 'Cerrar'} onClick={onClose} />
          </div>
          <div className="simple-body">
            <div className="icon-container" aria-hidden="true">
              <svg className="modal-icon neon-cyan" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h2 ref={exposureRef} id={titleId} className="title">
              {isEn ? 'Join the Creator Community!' : '¡Únete a la comunidad de creadores!'}
            </h2>
            <p id={descriptionId} className="description">
              {isEn
                ? 'You are one step away from downloading this model. Create a free account in 10 seconds to access daily downloads, save your favorites, and manage your collection.'
                : 'Estás a un paso de descargar este modelo. Crea una cuenta gratuita en 10 segundos para acceder a descargas diarias, guardar tus favoritos y gestionar tu colección.'}
            </p>
            <div className="modal-actions">
              <Button type="button" onClick={() => navigate('/register')} variant="cyan" width="100%" height="48px">
                {isEn ? 'Create Free Account' : 'Crear Cuenta Gratis'}
              </Button>
              <button type="button" className="btn-sec" onClick={() => navigate('/login')}>
                {isEn ? 'I have an account, Log In' : 'Ya tengo cuenta, Iniciar Sesión'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
