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
import { resolvePlanId } from '@/helpers/publicPlans.mjs';
import usePlanPreview from '@/hooks/usePlanPreview';
import { authHref, plansHref } from '@/helpers/authReturn.mjs';
import { rememberPaymentAsset } from '@/helpers/paymentReturn.mjs';
import { trackCommerce } from '@/helpers/commerce';
import {
    paymentContext, rememberMercadoPagoAttempt, startPaymentAttempt, trackPaymentAttemptEvent, withTimeout,
} from '@/helpers/paymentAttempt';
import PaymentMethodModal from './PaymentMethodModal';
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

    const continueWith = useCallback(plan => {
        if (!plan || !hydrated) return;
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
    }, [hydrated, paymentOnly, userId, assetPath, preview.assetId]);

    useEffect(() => {
        if (!paymentOnly || !selected || !hydrated || autoSelectedRef.current) return;
        autoSelectedRef.current = true;
        continueWith(selected);
    }, [paymentOnly, selected, hydrated, continueWith]);

    const close = () => {
        if (busy) return;
        const pending = attemptRef.current;
        attemptRef.current = null;
        if (pending) pending.then(id => trackPaymentAttemptEvent(id, 'modal_closed'));
        setStep(null);
        if (paymentOnly) onFlowClosed?.();
    };

    const selectMethod = async method => {
        if (!selected || busy || attemptRef.current || step !== 'methods') return;
        if (!userId) { setStep('access'); return; }
        const provider = method === 'paypal' ? 'PAYPAL' : 'MERCADOPAGO';
        setPaymentError('');
        trackCommerce('checkout_started', {
            planId: selected.id, surface: paymentOnly ? 'chat' : 'pricing', reason: provider.toLowerCase(),
            returnTo: assetPath, assetId: preview.assetId,
            amount: selected.total, currency: 'USD',
        });
        const pending = startPaymentAttempt(provider, selected.id, assetPath);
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
                planId: selected.id, userId, ...paymentContext(assetPath), attemptId: attempt,
            }, { timeout: 18000 });
            if (!data?.initPoint) throw new Error('Missing checkout URL');
            const tracked = data.attemptId || attempt;
            rememberMercadoPagoAttempt(tracked, data.preferenceId || null);
            if (tracked) await withTimeout(trackPaymentAttemptEvent(tracked, 'checkout_redirect'), 800);
            rememberPaymentAsset('mercadopago', data.preferenceId, userId, assetPath);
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

    const priceStatus = priceError ? (
        <div className="pricing-retry" role="alert">
            <p>{isEn ? 'We couldn’t confirm the current prices.' : 'No pudimos confirmar los precios actuales.'}</p>
            <button type="button" onClick={retry}>{isEn ? 'Try again' : 'Reintentar'}</button>
        </div>
    ) : <p role="status">{isEn ? 'Checking prices…' : 'Consultando precios…'}</p>;
    const returnPath = plansHref(isEn, assetPath, selected?.id);
    const showStatus = paymentOnly && (!plans || priceError);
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
            <PaymentMethodModal open={step === 'methods'} onClose={close} selectedPlan={selected}
                isEn={isEn} model={preview.model} busy={busy} paymentError={paymentError} onSelect={selectMethod} />
            <Dialog open={!!showStatus || step === 'paypal' || step === 'access'} onClose={close}
                aria-label={dialogTitle} fullWidth maxWidth="xs" slotProps={{ paper: { className: 'plan-checkout' } }}>
                <button type="button" className="plan-checkout__close" aria-label={isEn ? 'Close' : 'Cerrar'} onClick={close}>
                    <CloseRounded />
                </button>
                <h2>{dialogTitle}</h2>
                {showStatus ? priceStatus : selected && <>
                    {preview.model && <p className="plan-checkout__model">{preview.model.title}</p>}
                    <p>{selected.name} {isEn ? 'days' : 'días'} · {isEn ? 'One-time payment' : 'Pago único'} · <b>{priceText(selected.total, isEn)}</b></p>
                    {step === 'paypal' && <div className="plan-checkout__paypal">
                        <PayButton plan={selected} assetPath={assetPath} userId={userId} attemptId={attemptId} />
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
