'use client';

import { useEffect, useState } from 'react';
import HttpService from '@/services/HttpService';
import { readPublicPlans } from '@/helpers/publicPlans.mjs';

const http = new HttpService();

export default function usePublicPlans() {
    const [plans, setPlans] = useState(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        http.getRaw('/admin/settings/public/plans', { signal, timeout: 10000, silent: true })
            .then(({ data }) => {
                if (signal.aborted) return;
                const prices = readPublicPlans(data);
                if (prices) setPlans(prices);
                else setFailed(true);
            })
            .catch(() => {
                if (!signal.aborted) setFailed(true);
            });
        return () => controller.abort();
    }, [attempt]);

    const retry = () => {
        setPlans(null);
        setFailed(false);
        setAttempt(value => value + 1);
    };

    return { plans, failed, retry };
}
