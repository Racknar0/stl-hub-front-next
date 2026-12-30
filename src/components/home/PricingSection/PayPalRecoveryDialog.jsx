'use client';

import { useId } from 'react';
import Image from 'next/image';
import Dialog from '@mui/material/Dialog';
import CircularProgress from '@mui/material/CircularProgress';
import CloseRounded from '@mui/icons-material/CloseRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import CreditCardRounded from '@mui/icons-material/CreditCardRounded';
import SupportAgentRounded from '@mui/icons-material/SupportAgentRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import { priceText } from './PlanSelector';
import './PayPalRecoveryDialog.scss';

function recoveryText(state, en) {
  const t = (es, english) => en ? english : es;
  switch (state) {
    case 'cancelled':
      return [
        t('Pago cancelado', 'Payment canceled'),
        t('Tu compra quedó sin completar', 'Your purchase is incomplete'),
        t('Conservamos tu selección. Puedes volver a PayPal o elegir otro método de pago.',
          'We kept your selection. You can return to PayPal or choose a different payment method.'),
      ];
    case 'declined':
      return [
        t('Pago rechazado', 'Payment declined'),
        t('PayPal rechazó el pago', 'PayPal declined your payment'),
        t('Prueba con otro método de pago o cambia la tarjeta que usas en PayPal.',
          'Try another payment method or use a different card in PayPal.'),
      ];
    case 'error':
      return [
        t('Pago interrumpido', 'Checkout interrupted'),
        t('No pudimos completar la compra', 'We couldn’t complete checkout'),
        t('Vuelve a abrir PayPal o elige otro método. Conservamos tu selección.',
          'Reopen PayPal or choose another payment method. We kept your selection.'),
      ];
    default:
      return [
        t('Por confirmar', 'Awaiting confirmation'),
        t('Falta confirmar tu pago', 'Your payment is unconfirmed'),
        t('Para evitar un cobro doble, no vuelvas a pagar. Consulta el estado de la compra o pide ayuda.',
          'To avoid a duplicate charge, do not pay again. Check your payment status or contact support.'),
      ];
  }
}

export default function PayPalRecoveryDialog({ recovery, plan, model, isEn, onClose, onRetry, onMethods, onCheck, busy, feedback }) {
  const headingId = useId();
  const descriptionId = useId();
  if (!recovery) return null;
  const { state } = recovery;
  const [badge, heading, description] = recoveryText(state, isEn);
  const checking = state === 'pending' || state === 'review';
  const declined = state === 'declined';
  const retry = <button key="retry" type="button" onClick={onRetry} disabled={busy}>
    <RefreshRounded />{isEn ? 'Try PayPal again' : 'Volver a intentar con PayPal'}
  </button>;
  const methods = <button key="methods" type="button" onClick={onMethods} disabled={busy}>
    <CreditCardRounded />{isEn ? 'Choose another payment method' : 'Elegir otro método de pago'}
  </button>;
  return <Dialog open className="paypal-recovery" onClose={busy ? undefined : onClose} maxWidth={false}
    aria-labelledby={headingId} aria-describedby={descriptionId}>
    <div className="paypal-recovery__top">
      <div className="paypal-recovery__provider">
        <Image src="/payments_logos/paypal-logo.png" alt="" width={32} height={32} unoptimized />
        PayPal
        <span className={checking ? 'is-checking' : declined ? 'is-declined' : ''}>{badge}</span>
      </div>
      <button type="button" disabled={busy} aria-label={isEn ? 'Close' : 'Cerrar'} onClick={onClose}><CloseRounded /></button>
    </div>
    <h2 id={headingId}>{heading}</h2>
    <p id={descriptionId}>{description}</p>
    <div className="paypal-recovery__summary">
      {model?.title && <div className="paypal-recovery__model">
        {model.image && <Image src={model.image} alt="" width={58} height={58} unoptimized />}
        <div><small>{isEn ? 'Your model' : 'Tu modelo'}</small><strong>{model.title}</strong></div>
      </div>}
      <div className="paypal-recovery__total">
        <span>Premium · {plan.name} {isEn ? 'days' : 'días'}</span>
        {plan.total > 0 && <strong>{priceText(plan.total, isEn)}</strong>}
      </div>
    </div>
    <div className="paypal-recovery__actions" aria-busy={busy}>
      {checking ? (recovery.orderID && <button type="button" disabled={busy} onClick={onCheck}>
        {busy ? <CircularProgress size={19} color="inherit" /> : <ScheduleRounded />}
        {busy ? (isEn ? 'Checking status…' : 'Consultando estado…') : (isEn ? 'Check payment status' : 'Consultar estado')}
      </button>) : declined ? [methods, retry] : [retry, methods]}
    </div>
    {feedback && <p className="paypal-recovery__feedback" role="status">{feedback}</p>}
    <a className="paypal-recovery__support" target="_blank" rel="noopener noreferrer"
      href={(isEn ? '/en' : '') + '/soporte?category=payment'}>
      <SupportAgentRounded />{isEn ? 'I need help' : 'Necesito ayuda'}
    </a>
  </Dialog>;
}
