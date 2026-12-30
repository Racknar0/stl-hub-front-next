'use client';

import Image from 'next/image';
import Dialog from '@mui/material/Dialog';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import useVisitorCountry from '@/hooks/useVisitorCountry';
import './PaymentMethodModal.scss';

export default function PaymentMethodModal({
  open, onClose, selectedPlan, isEn, onSelect, model = null, busy = false, paymentError = '',
}) {
  const country = useVisitorCountry();
  if (!open || !selectedPlan) return null;

  const total = selectedPlan.total.toLocaleString(isEn ? 'en-US' : 'es-CO', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const mercadoPago = {
    id: 'mercadopago',
    logo: '/payments_logos/mercado-pago-logo.png',
    label: isEn ? 'Continue to Mercado Pago' : 'Continuar con Mercado Pago',
    detail: isEn ? 'PSE, Nequi and cards' : 'PSE, Nequi y tarjetas',
  };
  const paypal = {
    id: 'paypal',
    logo: '/payments_logos/paypal-logo.png',
    label: isEn ? 'Continue with PayPal' : 'Continuar con PayPal',
    detail: isEn ? 'PayPal account or card' : 'Cuenta PayPal o tarjeta',
  };
  const methods = !country || country === 'CO' ? [mercadoPago, paypal] : [paypal, mercadoPago];

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      className="payment-selection-modal"
      aria-labelledby="payment-selection-title"
      aria-describedby="payment-selection-summary"
    >
      <div className="payment-heading">
        <h2 id="payment-selection-title">{isEn ? 'How would you like to pay?' : '¿Cómo quieres pagar?'}</h2>
        <button type="button" onClick={onClose} disabled={busy} aria-label={isEn ? 'Back to plans' : 'Volver a los planes'}>
          <CloseRounded />
        </button>
      </div>

      <div id="payment-selection-summary">
        {model?.title && (
          <div className="payment-model">
            {model.image && <Image src={model.image} width={58} height={58} unoptimized alt="" />}
            <div>
              <span>{isEn ? 'Your model' : 'Tu modelo'}</span>
              <strong title={model.title}>{model.title}</strong>
            </div>
          </div>
        )}
        <div className="payment-total">
          <span>Premium · {selectedPlan.name} {isEn ? 'days' : 'días'}</span>
          <strong>US${total}</strong>
        </div>
        <p className="payment-terms">
          <VerifiedUserOutlined fontSize="inherit" />
          {isEn ? 'One-time payment. No automatic renewal.' : 'Pago único. Sin renovación automática.'}
        </p>
      </div>

      <div className="payment-method-list" aria-busy={busy}>
        {methods.map(method => (
          <button
            key={method.id}
            type="button"
            className="payment-method-btn"
            disabled={busy}
            onClick={() => onSelect(method.id)}
          >
            <Image src={method.logo} alt="" width={48} height={48} unoptimized />
            <span>
              <strong>{method.label}</strong>
              <small>{method.detail}</small>
            </span>
            <ArrowForwardRounded />
          </button>
        ))}
      </div>

      {busy && <p role="status">{isEn ? 'Opening Mercado Pago…' : 'Abriendo Mercado Pago…'}</p>}
      {paymentError && <p role="alert">{paymentError}</p>}
    </Dialog>
  );
}
