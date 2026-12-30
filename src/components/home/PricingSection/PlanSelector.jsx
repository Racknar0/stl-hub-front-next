'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import Dialog from '@mui/material/Dialog';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import ViewInArRounded from '@mui/icons-material/ViewInArRounded';
import { bestAnnualPlanId, PLAN_TERMS } from '@/helpers/publicPlans.mjs';

const priceNumber = (value, isEn) => value.toLocaleString(isEn ? 'en-US' : 'es-CO', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
});
export const priceText = (value, isEn) => 'US$' + priceNumber(value, isEn);

function ModelPreview({ model, loading, covers, isEn }) {
    const [enlarged, setEnlarged] = useState(false);
    const [broken, setBroken] = useState(null);
    const single = Boolean(model?.image && model.image !== broken);
    const images = single ? [model.image] : covers;
    const label = model ? (isEn ? 'Your model' : 'Tu modelo') : (isEn ? 'Premium catalog' : 'Catálogo Premium');
    const heading = model?.title || (isEn ? 'Find your next print' : 'Encuentra tu próxima impresión');
    const detail = model
        ? (isEn ? 'After payment, you’ll return here to download this model.' : 'Al confirmar el pago volverás a este modelo para descargarlo.')
        : (isEn ? 'Choose a duration and explore the entire Premium collection.' : 'Elige la duración y explora toda la colección Premium.');
    return (
        <div className={`plan-preview ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
            <div className="plan-preview__art" data-count={images.length}>
                {images.map(src => (
                    <Image key={src} src={src} alt="" unoptimized width={650} height={650} loading={single ? 'eager' : 'lazy'}
                        onError={e => { if (single) setBroken(src); else e.currentTarget.hidden = true; }} />
                ))}
                {!images.length && !loading && <ViewInArRounded aria-hidden="true" />}
            </div>
            {!loading && <>
                <span className="plan-preview__eyebrow"><ViewInArRounded aria-hidden="true" />{label}</span>
                <div className="plan-preview__caption">
                    <strong title={heading}>{heading}</strong>
                    <p>{detail}</p>
                </div>
                {single && <>
                    <button type="button" className="plan-preview__expand"
                        aria-label={isEn ? 'Enlarge model photo' : 'Ampliar foto del modelo'}
                        onClick={() => setEnlarged(true)}>
                        <OpenInFullRounded aria-hidden="true" />
                    </button>
                    <Dialog open={enlarged} onClose={() => setEnlarged(false)}
                        maxWidth="md" aria-label={heading} slotProps={{ paper: { className: 'plan-image-dialog' } }}>
                        <button type="button" aria-label={isEn ? 'Close' : 'Cerrar'} onClick={() => setEnlarged(false)}>
                            <CloseRounded />
                        </button>
                        <Image src={model.image} alt={heading} unoptimized width={900} height={900} />
                    </Dialog>
                </>}
            </>}
        </div>
    );
}

function BestPrice({ isEn }) {
    return (
        <span className="term-best-price">
            <StarRounded aria-hidden="true" />
            {isEn ? 'Best price' : 'Mejor precio'}
            <span className="visually-hidden">{isEn ? ' per 30 days' : ' por 30 días'}</span>
        </span>
    );
}

function PlanCards({ group, gridRef, plans, isEn, selected, bestPriceId, onChoose, onContinue, ready }) {
    return (
        <fieldset className="plan-cards" ref={gridRef} aria-busy={!plans}>
            <legend className="visually-hidden">{isEn ? 'Choose your access period' : 'Elige la duración del acceso'}</legend>
            {(plans || PLAN_TERMS).map(plan => {
                const active = selected?.id === plan.id;
                const duration = plan.name + (isEn ? ' days' : ' días');
                const id = group + '-' + plan.id;
                return (
                    <div key={plan.id} className={`plan-card${active ? ' is-selected' : ''}`}>
                        <input className="visually-hidden" type="radio" name={group} id={id} checked={active}
                            value={plan.id} onChange={() => onChoose(plan.id)} disabled={!plans} />
                        <label className="plan-card__info" htmlFor={id}>
                            <span className="plan-card__duration">
                                {duration}
                                {plan.id === bestPriceId && <BestPrice isEn={isEn} />}
                            </span>
                            <strong className="plan-card__amount">
                                <span className="visually-hidden">{isEn ? 'Total price ' : 'Pago total '}</span>
                                {plans ? <><span className="plan-card__currency">US$</span>{priceNumber(plan.total, isEn)}</> : '—'}
                            </strong>
                            <span className="plan-card__rate">
                                {plans ? priceText(plan.monthly, isEn) + (isEn ? ' per 30 days' : ' por 30 días') : '—'}
                            </span>
                        </label>
                        {active ? (
                            <button className="plan-card__action" type="button" disabled={!ready}
                                onClick={() => onContinue(selected)}
                                aria-label={`${isEn ? 'Continue' : 'Continuar'} · ${duration} · ${priceText(plan.total, isEn)}`}>
                                {isEn ? 'Continue' : 'Continuar'} <ArrowForwardRounded aria-hidden="true" />
                            </button>
                        ) : (
                            <label htmlFor={id} className="plan-card__action">
                                {plans ? (isEn ? 'Choose plan' : 'Elegir plan') : (isEn ? 'Loading…' : 'Cargando…')}
                            </label>
                        )}
                    </div>
                );
            })}
        </fieldset>
    );
}

export default function PlanSelector({
    embedded, sectionRef, gridRef, plans, preview, isEn, selected, onChoose, onContinue, priceError, priceStatus, ready,
}) {
    const group = useId();
    const Heading = embedded ? 'h2' : 'h1';
    const bestPriceId = bestAnnualPlanId(plans);
    const benefits = isEn
        ? ['Premium catalog', 'Virus and malware free', 'AI search', 'Daily updates']
        : ['Catálogo Premium', 'Libres de virus y malware', 'Búsqueda con IA', 'Novedades diarias'];

    return (
        <div ref={sectionRef} className={`plans-shell${embedded ? ' plans-shell--embedded' : ''}${preview ? '' : ' plans-shell--cards'}`}>
            {preview && <ModelPreview {...preview} isEn={isEn} />}
            <div className="plan-options">
                <Heading>{isEn ? <><span>Premium</span> access</> : <>Acceso <span>Premium</span></>}</Heading>
                <p className="plan-includes">
                    <strong>{isEn ? '1,000,000+' : '+1.000.000'}</strong> {isEn ? 'files' : 'de archivos'}
                </p>
                <ul className="plan-benefits" aria-label={isEn ? 'Included in every plan' : 'Incluido en todos los planes'}>
                    {benefits.map(text => <li key={text}><CheckRounded aria-hidden="true" />{text}</li>)}
                </ul>
                {priceError ? priceStatus : <>
                    {!preview ? (
                        <PlanCards group={group} gridRef={gridRef} plans={plans} isEn={isEn}
                            selected={selected} bestPriceId={bestPriceId} onChoose={onChoose}
                            onContinue={onContinue} ready={ready} />
                    ) : <fieldset ref={gridRef} aria-busy={!plans}>
                        <legend className="visually-hidden">{isEn ? 'Choose your access period' : 'Elige la duración del acceso'}</legend>
                        <div className="term-grid term-grid--labels" aria-hidden="true">
                            <span>{isEn ? 'Duration' : 'Duración'}</span>
                            <span>{isEn ? 'Per 30 days' : 'Por 30 días'}</span>
                            <span>{isEn ? 'Total price' : 'Pago total'}</span>
                        </div>
                        {(plans || PLAN_TERMS).map(plan => (
                            <label className={`term-grid term-option ${selected?.id === plan.id ? 'is-selected' : ''}`} key={plan.id}>
                                <span>
                                    <input type="radio" name={group} checked={selected?.id === plan.id}
                                        value={plan.id} onChange={() => onChoose(plan.id)} disabled={!plans} />
                                    {plan.name} {isEn ? 'days' : 'días'}
                                </span>
                                <span>
                                    {plan.id === bestPriceId && <BestPrice isEn={isEn} />}
                                    {plans ? <>{priceText(plan.monthly, isEn)}<span className="visually-hidden">{isEn ? ' per 30 days' : ' por 30 días'}</span></> : '—'}
                                </span>
                                <strong><span className="visually-hidden">{isEn ? 'Total price ' : 'Pago total '}</span>{plans ? priceText(plan.total, isEn) : '—'}</strong>
                            </label>
                        ))}
                    </fieldset>}
                    <p className="plan-terms"><VerifiedUserOutlined aria-hidden="true" />
                        <span><b>{isEn ? 'One-time payment.' : 'Pago único.'}</b> {isEn ? 'No automatic renewal.' : 'Sin renovación automática.'}</span>
                    </p>
                    {preview && <button type="button" className="plan-continue" disabled={!selected || !ready}
                        onClick={() => onContinue(selected)} aria-live="polite">
                        {selected ? <>{isEn ? 'Continue' : 'Continuar'} · {priceText(selected.total, isEn)}<ArrowForwardRounded /></>
                            : (isEn ? 'Checking prices…' : 'Consultando precios…')}
                    </button>}
                </>}
            </div>
        </div>
    );
}
