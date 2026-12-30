'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import CloseRounded from '@mui/icons-material/CloseRounded';
import Link from 'next/link';
import { sendGTMEvent } from '@next/third-parties/google';
import PayButton from '../../common/PaypalButton/PayButton';
import useStore from '@/store/useStore';
import HttpService from '@/services/HttpService';
import useResolvedLanguage from '@/hooks/useResolvedLanguage';
import usePublicPlans from '@/hooks/usePublicPlans';
import { PLAN_TERMS, resolvePlanId } from '@/helpers/publicPlans.mjs';
import usePlanPreview from '@/hooks/usePlanPreview';
import { authHref, plansHref } from '@/helpers/authReturn.mjs';
import { confirmPaymentAsset, rememberPaymentAsset } from '@/helpers/paymentReturn.mjs';
import { rememberPurchase } from '@/helpers/purchaseReceipt.mjs';
import { clearPayPal, holdPayPal, pendingPayPal, recoveryResult } from '@/helpers/paypalRecovery.mjs';
import { trackCommerce } from '@/helpers/commerce';
import {
    paymentContext, rememberMercadoPagoAttempt, startPaymentAttempt, trackPaymentAttemptEvent, withTimeout,
} from '@/helpers/paymentAttempt';
import PaymentMethodModal from './PaymentMethodModal';
import PayPalRecoveryDialog from './PayPalRecoveryDialog';
import PlanSelector, { priceText } from './PlanSelector';
import './PricingSection.scss';

const http = new HttpService();

export default function PricingSection({
    assetPath = null, initialPlanId, embedded = false,
    // El chat puede abrir directamente el pago de un plan, sin otra tabla.
    autoSelectPlanId = null, paymentOnly = false, onFlowClosed,
}) {
    const isEn = useResolvedLanguage() === 'en';
    const userId = useStore(s => s.userId);
    const hydrated = useStore(s => s.hydrated);
    const { plans, failed, retry } = usePublicPlans();
    const preview = usePlanPreview(assetPath, isEn, Boolean(assetPath));
    const [planId, setPlanId] = useState(() => paymentOnly ? autoSelectPlanId : resolvePlanId(initialPlanId));
    const selected = plans?.find(p => p.id === planId) || null;
    const priceError = failed || (paymentOnly && plans && !selected);
    const [step, setStep] = useState(null);
    const [busy, setBusy] = useState(false);
    const [paymentError, setPaymentError] = useState('');
    const [attemptId, setAttemptId] = useState(null);
    const attemptRef = useRef(null);
    const [recovery, setRecovery] = useState(null);
    const [feedback, setFeedback] = useState('');
    const checking = useRef(false);
    const recoveryLink = useRef(null);
    const restored = useRef(null);
    const ownerRef = useRef(userId);
    const checkoutPath = recovery ? recovery.assetPath : assetPath;
    const otherPreview = usePlanPreview(checkoutPath, isEn, !!checkoutPath && checkoutPath !== assetPath);
    const checkoutPreview = checkoutPath === assetPath ? preview : otherPreview;
    const recoveryPlan = recovery && PLAN_TERMS.find(p => p.id === recovery.planId);
    const gridRef = useRef(null);
    const sectionRef = useRef(null);
    const setHomePlansVisible = useStore(s => s.setHomePlansVisible);
    const viewedRef = useRef(false);
    const autoSelectedRef = useRef(false);

    // La barra fija y el saludo automático pueden cubrir los precios en la portada.
    useEffect(() => {
        if (!embedded || !sectionRef.current || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(([entry]) => setHomePlansVisible(entry.isIntersecting));
        observer.observe(sectionRef.current);
        return () => {
            observer.disconnect();
            setHomePlansVisible(false);
        };
    }, [embedded, setHomePlansVisible]);

    // La portada también monta la sección, a menudo fuera de pantalla.
    useEffect(() => {
        if (!plans || !gridRef.current || paymentOnly || viewedRef.current) return;
        const onView = () => {
            if (viewedRef.current) return;
            viewedRef.current = true;
            trackCommerce('pricing_view', { surface: 'pricing', returnTo: assetPath, assetId: preview.assetId });
        };
        if (typeof IntersectionObserver === 'undefined') {
            onView();
            return;
        }
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry?.isIntersecting) return;
            onView();
            observer.disconnect();
        });
        observer.observe(gridRef.current);
        return () => observer.disconnect();
    }, [paymentOnly, plans, assetPath, preview.assetId]);

    const showPending = useCallback(item => {
        if (!item) return false;
        setRecovery({ ...item, state: 'pending' });
        setPlanId(item.planId);
        setFeedback('');
        setStep('recovery');
        return true;
    }, []);

    // En la portada no interrumpir la navegación. Verificar al iniciar un pago.
    useEffect(() => {
        if (!hydrated || !userId || embedded || paymentOnly || restored.current === userId) return;
        restored.current = userId;
        showPending(pendingPayPal(userId));
    }, [hydrated, userId, embedded, paymentOnly, showPending]);

    useEffect(() => {
        const previous = ownerRef.current;
        ownerRef.current = userId;
        if (!previous || previous === userId) return;
        checking.current = false;
        restored.current = null;
        setAttemptId(null);
        setRecovery(null);
        setStep(null);
        setBusy(false);
        attemptRef.current = recoveryLink.current = null;
    }, [userId]);

    const continueWith = useCallback(plan => {
        if (!plan || !hydrated) return;
        if (showPending(pendingPayPal(userId))) return;
        const surface = paymentOnly ? 'chat' : 'pricing';
        trackCommerce('plan_selected', {
            planId: plan.id, surface, amount: plan.total, currency: 'USD', returnTo: assetPath, assetId: preview.assetId,
        });
        http.postData('metrics/plan-click', { planId: plan.id }).catch(() => {});
        if (!userId) {
            setStep('access');
            return;
        }
        setPaymentError('');
        setStep('methods');
        sendGTMEvent({
            event: 'begin_checkout', value: plan.total, currency: 'USD',
            ecommerce: {
                value: plan.total, currency: 'USD',
                items: [{ item_id: plan.id, item_name: `Plan ${plan.name} days`, price: plan.total, quantity: 1 }],
            },
        });
    }, [hydrated, paymentOnly, userId, assetPath, preview.assetId, showPending]);

    useEffect(() => {
        if (!paymentOnly || !selected || !hydrated || autoSelectedRef.current) return;
        autoSelectedRef.current = true;
        continueWith(selected);
    }, [paymentOnly, selected, hydrated, continueWith]);

    const close = () => {
        if (busy || checking.current) return;
        const pending = attemptRef.current;
        attemptRef.current = null;
        if (pending && step === 'paypal') pending.then(id => trackPaymentAttemptEvent(id, 'modal_closed'));
        recoveryLink.current = null;
        setRecovery(null);
        setFeedback('');
        setAttemptId(null);
        setStep(null);
        if (paymentOnly) onFlowClosed?.();
    };

    const selectMethod = async method => {
        if (!selected || busy || attemptRef.current || checking.current) return;
        if (step !== 'methods' && !(step === 'recovery' && method === 'paypal' &&
            ['cancelled', 'error', 'declined'].includes(recovery?.state))) return;
        if (!userId) { setStep('access'); return; }
        if (showPending(pendingPayPal(userId))) return;
        const provider = method === 'paypal' ? 'PAYPAL' : 'MERCADOPAGO';
        setPaymentError('');
        trackCommerce('checkout_started', {
            planId: selected.id, surface: paymentOnly ? 'chat' : 'pricing', reason: provider.toLowerCase(),
            returnTo: checkoutPath, assetId: checkoutPreview.assetId,
            amount: selected.total, currency: 'USD',
        });
        const link = recoveryLink.current;
        const pending = link
            ? withTimeout(link, 1250).then(id => startPaymentAttempt(provider, selected.id, checkoutPath, id))
            : startPaymentAttempt(provider, selected.id, checkoutPath);
        attemptRef.current = pending;
        if (method === 'paypal') {
            setAttemptId(null);
            pending.then(id => { if (attemptRef.current === pending) setAttemptId(id); });
            setStep('paypal');
            return;
        }

        setBusy(true);
        try {
            const attempt = await withTimeout(pending, 2000);
            const { data } = await http.postData('payments/mercadopago/preference', {
                planId: selected.id, userId, ...paymentContext(checkoutPath), attemptId: attempt,
            }, { timeout: 18000 });
            if (!data?.initPoint) throw new Error('Missing checkout URL');
            const tracked = data.attemptId || attempt;
            rememberMercadoPagoAttempt(tracked, data.preferenceId || null);
            if (tracked) await withTimeout(trackPaymentAttemptEvent(tracked, 'checkout_redirect'), 800);
            rememberPaymentAsset('mercadopago', data.preferenceId, userId, checkoutPath);
            window.location.assign(data.initPoint);
        } catch {
            setPaymentError(isEn
                ? 'Could not open Mercado Pago. Try again or choose another method.'
                : 'No pudimos abrir Mercado Pago. Inténtalo de nuevo o elige otro método.');
        } finally {
            attemptRef.current = null;
            setBusy(false);
        }
    };

    function payPalContext(info) {
        return { ...info, userId: String(userId), planId: selected?.id || recovery?.planId,
            total: selected?.total ?? recovery?.total, assetPath: checkoutPath };
    }

    function processing(info) {
        if (useStore.getState().userId !== userId || showPending(pendingPayPal(userId))) return false;
        const item = holdPayPal(payPalContext({ ...info, captureRequested: true }));
        if (!item || item.orderID !== info.orderID) {
            showPending(item || payPalContext(info));
            return false;
        }
        checking.current = true;
        setBusy(true);
        return true;
    }

    function success({ orderID }) {
        clearPayPal(userId, orderID);
        return useStore.getState().userId === userId;
    }

    function offerRecovery(info) {
        const attempt = attemptRef.current;
        attemptRef.current = null;
        checking.current = false;
        setBusy(false);
        if (useStore.getState().userId !== userId) return;
        const item = payPalContext(info);
        if (info.state === 'pending' || info.state === 'review') {
            const held = holdPayPal(item);
            if (held && held.orderID !== item.orderID) { showPending(held); return; }
        } else clearPayPal(userId, item.orderID);
        recoveryLink.current = Promise.resolve(info.attemptId || attempt).then(async id => {
            if (id) await trackPaymentAttemptEvent(id, 'paypal_recovery_view', { detail: info.state });
            return id || null;
        });
        setRecovery(item);
        setFeedback('');
        setStep('recovery');
    }

    async function checkPayment() {
        if (checking.current || !recovery?.orderID || String(userId) !== recovery.userId) return;
        checking.current = true;
        setBusy(true);
        setFeedback('');
        const { orderID, attemptId: original, captureRequested } = recovery;
        trackPaymentAttemptEvent(original, 'paypal_recovery_check');
        try {
            const { data } = await http.postData('payments/paypal/status', {
                orderID, attemptId: original, captureRequested,
            }, { timeout: 18000, silent: true });
            if (useStore.getState().userId !== userId) return;
            const result = recoveryResult(recovery, data);
            if (result === 'paid') {
                clearPayPal(userId, orderID);
                rememberPaymentAsset('paypal', orderID, userId, recovery.assetPath);
                confirmPaymentAsset('paypal', orderID, data);
                rememberPurchase(data, sendGTMEvent);
                window.location.assign('/payment-success?' + new URLSearchParams({
                    value: data.amount, currency: data.currency || 'USD',
                }));
            } else if (result === 'pending' || result === 'review') {
                setFeedback(result === 'pending'
                    ? (isEn ? 'Still pending. Check again in a few minutes.' : 'Sigue pendiente. Consulta de nuevo en unos minutos.')
                    : (isEn ? 'We need to review this order. Contact support before paying again.' : 'Necesitamos revisar la orden. Contacta con soporte antes de volver a pagar.'));
            } else {
                offerRecovery({ state: result, orderID, attemptId: data.attemptId || original });
            }
        } catch {
            setFeedback(isEn ? 'Could not verify the payment. Check again or contact support.'
                : 'No pudimos verificar el pago. Vuelve a consultar o pide ayuda.');
        } finally {
            checking.current = false;
            setBusy(false);
        }
    }

    const priceStatus = priceError ? (
        <div className="pricing-retry" role="alert">
            <p>{isEn ? 'We couldn’t confirm the current prices.' : 'No pudimos confirmar los precios actuales.'}</p>
            <button type="button" onClick={retry}>{isEn ? 'Try again' : 'Reintentar'}</button>
        </div>
    ) : <p role="status">{isEn ? 'Checking prices…' : 'Consultando precios…'}</p>;
    const returnPath = plansHref(isEn, assetPath, selected?.id);
    const showStatus = paymentOnly && (!plans || priceError) && step !== 'recovery';
    const dialogTitle = showStatus ? (isEn ? 'Plan price' : 'Precio del plan')
        : step === 'paypal' ? (isEn ? 'Pay with PayPal' : 'Pagar con PayPal')
        : (isEn ? 'Sign in to continue' : 'Inicia sesión para continuar');

    return (
        <>
            {!paymentOnly && <PlanSelector
                embedded={embedded} sectionRef={sectionRef} gridRef={gridRef} plans={plans} preview={assetPath ? preview : null} isEn={isEn}
                selected={selected} onChoose={setPlanId} onContinue={continueWith} ready={hydrated}
                priceError={priceError} priceStatus={priceStatus}
            />}
            {step === 'recovery' && recoveryPlan && recovery.userId === String(userId) &&
                <PayPalRecoveryDialog recovery={recovery} plan={{ ...recoveryPlan, total: recovery.total }}
                    isEn={isEn} model={checkoutPreview.model} busy={busy}
                    feedback={feedback || ((!selected && priceError && recovery.state !== 'pending')
                        ? (isEn ? 'Prices unavailable. Try again to refresh.' : 'Precios no disponibles. Reintenta para actualizarlos.') : '')}
                    onClose={close} onCheck={checkPayment} onRetry={() => selected ? selectMethod('paypal') : retry()}
                    onMethods={() => { if (!selected) return retry(); setPaymentError(''); setStep('methods'); }} />}
            <PaymentMethodModal open={step === 'methods'} onClose={close} selectedPlan={selected}
                isEn={isEn} model={checkoutPreview.model} busy={busy} paymentError={paymentError} onSelect={selectMethod} />
            <Dialog open={!!showStatus || step === 'paypal' || step === 'access'} onClose={close}
                aria-label={dialogTitle} fullWidth maxWidth="xs" slotProps={{ paper: { className: 'plan-checkout' } }}>
                <button type="button" className="plan-checkout__close" disabled={busy} aria-label={isEn ? 'Close' : 'Cerrar'} onClick={close}>
                    <CloseRounded />
                </button>
                <h2>{dialogTitle}</h2>
                {showStatus ? priceStatus : selected && <>
                    {checkoutPreview.model && <p className="plan-checkout__model">{checkoutPreview.model.title}</p>}
                    <p>{selected.name} {isEn ? 'days' : 'días'} · {isEn ? 'One-time payment' : 'Pago único'} · <b>{priceText(selected.total, isEn)}</b></p>
                    {step === 'paypal' && <div className="plan-checkout__paypal">
                        <PayButton plan={selected} assetPath={checkoutPath} userId={userId} attemptId={attemptId}
                            attemptPromise={attemptRef.current}
                            onProcessing={processing} onSuccess={success} onRecovery={offerRecovery} />
                    </div>}
                    {step === 'access' && <>
                        <Link className="plan-continue" href={authHref(isEn ? '/en/login' : '/login', returnPath)}>
                            {isEn ? 'Sign in' : 'Iniciar sesión'}
                        </Link>
                        <Link className="plan-checkout__register" href={authHref(isEn ? '/en/register' : '/register', returnPath)}>
                            {isEn ? 'Create a free account' : 'Crear cuenta gratis'}
                        </Link>
                    </>}
                </>}
            </Dialog>
        </>
    );
}
