// Solo el servidor sabe si puede ofrecerse un segundo pago tras la aprobación.
export function captureOutcome(data, orderID, planId, captureRequested = true) {
    if (!orderID || !planId || data?.orderID !== orderID || data.planId !== planId) return 'pending';
    if (data.success === true && data.status === 'COMPLETED' && data.activated === true &&
        data.capture?.id === orderID && data.capture.status === 'COMPLETED') return 'completed';
    if (data.success !== false || data.canRetry !== true || data.activated || data.capture) return 'pending';
    if (data.status === 'REJECTED') return 'declined';
    if (data.status === 'CANCELLED') return 'cancelled';
    if (data.status === 'NOT_APPROVED' && captureRequested === false) return 'error';
    return 'pending';
}

// Una instancia por apertura del botón. Los callbacks del SDK pueden repetirse
// o llegar cuando ya se está verificando el cobro.
export function createPayPalCheckout({ planId, getAttempt, active, order, created, capture, track, processing, recover, complete }) {
    let orderID = null;
    let serverAttempt;
    let clicked = false;
    let creating;
    let approving;
    let captureRequested = false;
    let finished = false;

    const ids = () => ({ orderID, attemptId: serverAttempt || getAttempt() });
    const closed = () => finished || !active();
    function event(type, info) {
        try { track(ids().attemptId, type, info); } catch { /* La telemetría es opcional. */ }
    }
    function finish(state) {
        if (closed()) return;
        finished = true;
        recover({ ...ids(), state, captureRequested });
    }
    function fail(detail = 'sdk_error') {
        if (closed() || approving) return;
        if (!orderID) event('paypal_error', { detail });
        finish(orderID ? 'pending' : 'error');
    }
    async function create() {
        try {
            const data = await order(ids().attemptId);
            if (closed()) throw new Error('Checkout closed');
            if (!data?.id || typeof data.id !== 'string') throw new Error('Missing PayPal order');
            orderID = data.id;
            serverAttempt = data.attemptId;
            created(orderID);
            return orderID;
        } catch {
            fail('order_failed');
            throw new Error('PayPal order unavailable');
        }
    }
    async function approve(data) {
        if (closed()) return;
        if (!orderID || data?.orderID !== orderID) return finish('pending');
        if (processing(ids()) === false) {
            finished = true;
            return;
        }
        event('paypal_approved', { data: { orderID } });
        captureRequested = true;
        let result;
        try {
            result = await capture(orderID);
        } catch {
            return finish('pending');
        }
        if (closed()) return;
        const outcome = captureOutcome(result, orderID, planId);
        if (outcome !== 'completed') return finish(outcome);
        finished = true;
        complete({ ...ids(), data: result });
    }

    return {
        onClick(data, actions) {
            if (closed() || clicked || creating || approving) return actions?.reject?.();
            clicked = true;
            const fundingSource = data?.fundingSource || null;
            event('paypal_button_clicked', { detail: fundingSource, data: { fundingSource } });
        },
        createOrder() {
            if (closed() || approving) return Promise.reject(new Error('Checkout closed'));
            creating ??= create();
            return creating;
        },
        onApprove(data) {
            approving ??= approve(data);
            return approving;
        },
        onCancel(data) {
            if (closed() || approving) return;
            if (orderID && data?.orderID && data.orderID !== orderID) return finish('pending');
            event('paypal_cancelled', { data: { orderID: orderID || data?.orderID || null } });
            finish('cancelled');
        },
        onError: () => fail(),
        unavailable: () => fail('sdk_unavailable'),
    };
}
