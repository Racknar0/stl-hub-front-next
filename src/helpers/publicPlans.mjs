// Los plazos son fijos. Los importes y descuentos solo los proporciona el servidor.
export const PLAN_TERMS = [
    { id: '1m', name: '30' },
    { id: '3m', name: '90' },
    { id: '6m', name: '180' },
    { id: '12m', name: '365' },
];

export function resolvePlanId(requested) {
    return PLAN_TERMS.some(term => term.id === requested) ? requested : '3m';
}

// Comparamos la misma unidad que se muestra en la columna «Por 30 días».
export function bestAnnualPlanId(plans) {
    const annual = plans?.find(plan => plan.id === '12m');
    if (!annual || plans.length !== PLAN_TERMS.length) return null;
    return plans.every(plan => plan === annual || annual.monthly < plan.monthly) ? annual.id : null;
}

export function readPublicPlans(data) {
    const plans = data?.plans;
    if (data?.success !== true || !Array.isArray(plans) || plans.length !== PLAN_TERMS.length) {
        return null;
    }

    // El pago utiliza el id del plan. No mostrar un plazo o importe de otro plan.
    const byId = new Map(plans.map(plan => [plan?.id, plan]));
    const ordered = PLAN_TERMS.map(term => byId.get(term.id));
    const valid = ordered.every((plan, index) => {
        if (!plan || String(plan.name) !== PLAN_TERMS[index].name) return false;
        if (!Number.isFinite(plan.total) || plan.total <= 0) return false;
        if (!Number.isFinite(plan.monthly) || plan.monthly <= 0) return false;
        if (plan.save != null && typeof plan.save.amount !== 'string') return false;
        return plan.monthly === Number((plan.total / (Number(plan.name) / 30)).toFixed(2));
    });
    return valid ? ordered : null;
}
