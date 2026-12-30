'use client';
import React, { useEffect, useState } from 'react';
import { sendPendingPurchase } from '@/helpers/purchaseReceipt.mjs';
import { confirmedPayment, takePaymentReturn } from '@/helpers/paymentReturn.mjs';
import Button from '@/components/layout/Buttons/Button';
import HttpService from '@/services/HttpService';
import useStore from '@/store/useStore';
import { sendGTMEvent } from '@next/third-parties/google';
import useResolvedLanguage from '../../../hooks/useResolvedLanguage';

export default function PaymentSuccessPage() {
    const resolvedLanguage = useResolvedLanguage();
    const isEn = resolvedLanguage === 'en';
    const userId = useStore(s => s.userId);
    const hydrated = useStore(s => s.hydrated);
    const [state, setState] = useState('checking');
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        sendPendingPurchase(sendGTMEvent);
    }, []);

    useEffect(() => {
        if (!hydrated) return;
        const payment = confirmedPayment(userId);
        if (!payment) {
            setState('unverified');
            return;
        }

        const http = new HttpService();
        const controller = new AbortController();
        const { signal } = controller;
        let timer;

        const checkAccess = async (retryOnce) => {
            let subscription;
            try {
                const { data } = await http.getRaw('/me/profile', { signal, timeout: 8000, silent: true });
                subscription = data?.subscription;
            } catch {
                // Se reintenta solo la consulta de acceso, nunca el cobro.
            }
            if (signal.aborted || userId !== useStore.getState().userId) return;
            if (subscription?.status !== 'ACTIVE') {
                if (retryOnce) timer = setTimeout(() => checkAccess(false), 1500);
                else setState('waiting');
                return;
            }

            const result = takePaymentReturn(userId, payment, subscription);
            if (result?.asset) {
                // Recargar también el perfil de la cabecera. Atrás no repite la confirmación.
                window.location.replace(result.asset);
                return;
            }
            setState(result ? 'success' : 'unverified');
        };

        setState('checking');
        checkAccess(true);
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [hydrated, userId, retry]);

    const title = {
        checking: isEn ? 'Checking your access…' : 'Comprobando tu acceso…',
        waiting: isEn ? 'Payment confirmed' : 'Pago confirmado',
        success: isEn ? 'Payment successful!' : '¡Pago exitoso!',
        unverified: isEn ? 'Payment status' : 'Estado del pago',
    };
    const message = {
        waiting: isEn
            ? 'We couldn’t verify Premium access yet. Check again without paying a second time.'
            : 'Aún no pudimos verificar tu acceso Premium. Consulta el estado sin volver a pagar.',
        success: isEn
            ? 'Your Premium membership is active. Thank you for your purchase!'
            : 'Tu membresía Premium ya está activa. ¡Gracias por tu compra!',
        unverified: isEn
            ? 'Check your account to see whether your membership is active.'
            : 'Consulta tu cuenta para comprobar si tu membresía está activa.',
    };

    return (
        <div style={{
            minHeight: '70vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '40px 20px',
            color: '#f8fafc'
        }}>
            {state === 'success' && <div style={{
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                borderRadius: '50%',
                padding: '20px',
                marginBottom: '24px'
            }}>
                <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    viewBox="0 0 24 24" 
                    fill="none" 
                    stroke="#22c55e" 
                    strokeWidth="2" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    style={{ width: 80, height: 80 }}
                >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
            </div>}
            
            <h1 role="status" style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: 16 }}>
                {title[state]}
            </h1>
            
            {state !== 'checking' && (
                <>
                    <p style={{ color: '#94a3b8', fontSize: '1.15rem', maxWidth: 500, marginBottom: 32, lineHeight: 1.6 }}>
                        {message[state]}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
                        {state === 'waiting' ? (
                            <Button variant="purple" onClick={() => setRetry(value => value + 1)}>
                                {isEn ? 'Check status' : 'Consultar estado'}
                            </Button>
                        ) : (
                            <Button variant="purple" href={isEn ? '/en' : '/'}>
                                {isEn ? 'Go to Homepage' : 'Volver al inicio'}
                            </Button>
                        )}
                        {state !== 'success' && (
                            <Button variant="cyan" href={isEn ? '/en/account' : '/account'}>
                                {isEn ? 'My account' : 'Mi cuenta'}
                            </Button>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
