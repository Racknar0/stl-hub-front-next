'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js';
import HttpService from '@/services/HttpService';
import useResolvedLanguage from '@/hooks/useResolvedLanguage';
import { paymentContext, trackPaymentAttemptEvent, withTimeout } from '@/helpers/paymentAttempt';
import { rememberPurchase } from '@/helpers/purchaseReceipt.mjs';
import { confirmPaymentAsset, rememberPaymentAsset } from '@/helpers/paymentReturn.mjs';
import { sendGTMEvent } from '@next/third-parties/google';
import { createPayPalCheckout } from './paypalCheckout.mjs';

const http = new HttpService();

// La librería lanza excepciones de render si el navegador bloquea el SDK.
class PayPalBoundary extends React.Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() { this.props.onFailure(); }
    render() { return this.state.failed ? null : this.props.children; }
}

function Unavailable({ notify }) {
    useEffect(() => { notify(); }, [notify]);
    return null;
}

function Buttons({ checkout, onReady, processing }) {
    const [{ isRejected }] = usePayPalScriptReducer();
    if (isRejected) return <Unavailable notify={checkout.unavailable} />;
    return (
        <PayPalButtons
            style={{ layout: 'vertical', color: 'gold', shape: 'sharp' }}
            disabled={processing}
            onInit={onReady}
            onClick={checkout.onClick}
            createOrder={checkout.createOrder}
            onApprove={checkout.onApprove}
            onCancel={checkout.onCancel}
            onError={checkout.onError}
        >
            <Unavailable notify={checkout.unavailable} />
        </PayPalButtons>
    );
}

function PayPalAttempt({ plan, userId, assetPath, attemptId, attemptPromise, onRecovery, onProcessing, onSuccess }) {
    const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
    const isEn = useResolvedLanguage() === 'en';
    const [phase, setPhase] = useState('loading');
    const mounted = useRef(true);
    const latest = useRef({ attemptId, onRecovery, onProcessing, onSuccess });
    useEffect(() => {
        latest.current = { attemptId, onRecovery, onProcessing, onSuccess };
    }, [attemptId, onRecovery, onProcessing, onSuccess]);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    const [checkout] = useState(() => createPayPalCheckout({
        planId: plan.id,
        active: () => mounted.current,
        getAttempt: () => latest.current.attemptId,
        track: trackPaymentAttemptEvent,
        order: async id => {
            setPhase('creating');
            // El botón puede estar listo antes de que el servidor asigne el intento.
            const currentAttempt = id || (attemptPromise ? await withTimeout(attemptPromise, 2500) : null);
            if (!mounted.current) throw new Error('Checkout closed');
            const { data } = await http.postData('payments/paypal/order', {
                planId: plan.id, userId, ...paymentContext(assetPath), attemptId: currentAttempt,
            }, { timeout: 18000, silent: true });
            return data;
        },
        created: orderID => {
            rememberPaymentAsset('paypal', orderID, userId, assetPath);
            setPhase('ready');
        },
        processing: ids => {
            if (latest.current.onProcessing?.(ids) === false) return false;
            setPhase('processing');
        },
        capture: async orderID => {
            const { data } = await http.postData('payments/paypal/capture', {
                orderID, planId: plan.id, userId, ...paymentContext(assetPath),
            }, { timeout: 30000, silent: true });
            return data;
        },
        recover: info => {
            setPhase(info.state === 'pending' ? 'pending' : 'stopped');
            latest.current.onRecovery?.(info);
        },
        complete: info => {
            if (latest.current.onSuccess?.(info) === false) return;
            confirmPaymentAsset('paypal', info.orderID, info.data);
            rememberPurchase(info.data, sendGTMEvent);
            const query = new URLSearchParams({
                value: info.data.amount || plan.total, currency: info.data.currency || 'USD',
            });
            window.location.href = '/payment-success?' + query;
        },
    }));

    useEffect(() => {
        if (phase !== 'loading') return;
        const timer = setTimeout(checkout.unavailable, 15000);
        return () => clearTimeout(timer);
    }, [checkout, phase]);

    const stopped = phase === 'stopped' || phase === 'pending';
    const message = {
        loading: isEn ? 'Loading PayPal…' : 'Cargando PayPal…',
        creating: isEn ? 'Opening PayPal…' : 'Abriendo PayPal…',
        processing: isEn ? 'Verifying payment…' : 'Verificando el pago…',
        stopped: isEn ? 'Checkout stopped.' : 'El pago se interrumpió.',
        pending: isEn ? 'Payment not confirmed yet. Do not pay again.' : 'Pago sin confirmar. No vuelvas a pagar.',
    }[phase];
    return (
        <>
            {message && <span role={stopped ? 'alert' : 'status'} className="d-block py-2 text-dark">{message}</span>}
            {!stopped && <PayPalBoundary onFailure={checkout.unavailable}>
                {clientId ? <PayPalScriptProvider options={{ 'client-id': clientId }}>
                    <Buttons checkout={checkout} processing={phase === 'processing'}
                        onReady={() => setPhase(prev => prev === 'loading' ? 'ready' : prev)} />
                </PayPalScriptProvider> : <Unavailable notify={checkout.unavailable} />}
            </PayPalBoundary>}
        </>
    );
}

export default function PayButton(props) {
    return <PayPalAttempt key={JSON.stringify([props.userId, props.plan.id, props.assetPath])} {...props} />;
}
