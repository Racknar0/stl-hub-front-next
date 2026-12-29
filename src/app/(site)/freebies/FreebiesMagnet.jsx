'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { modelCardProps } from '@/hooks/useModelView';
import useStore from '@/store/useStore';
import HttpService from '@/services/HttpService';
import CardImageSlider from '@/components/common/CardImageSlider/CardImageSlider';
import AssetModal from '@/components/common/AssetModal/AssetModal';
import ReviewPromptModal from '@/components/common/ReviewPromptModal/ReviewPromptModal';
import { isAssetNSFW } from '@/helpers/nsfwHelper';
import useResolvedLanguage from '@/hooks/useResolvedLanguage';
import { markReviewDone } from '@/services/ReviewService';
import useMagnet from './useMagnet';
import './FreebiesMagnet.scss';

const TRANSLATIONS = {
  es: {
    title: 'Minijuego de Regalos del Día',
    subtitle: 'Lanza el dado hasta {count} veces al día para revelar modelos premium gratuitos.',
    rollsToday: 'Tiradas de hoy',
    rollDice: 'Lanzar dado',
    rolling: 'Lanzando...',
    comeBack: 'Vuelve mañana',
    unlock: 'Opina y desbloquea',
    unlockHint: 'Deja tu opinión y desbloquea tu última tirada de hoy.',
    secret: 'Modelo secreto',
    rotate: 'Los regalos rotan cada 24 horas',
    viewAll: 'Ver todos los regalos',
    loading: 'Cargando regalos...',
    errorLoading: 'Error al cargar los regalos del día. Por favor, intenta de nuevo.',
    errorRoll: 'No se pudo lanzar el dado. Intenta de nuevo.',
    retry: 'Reintentar',
  },
  en: {
    title: 'Daily Gifts Minigame',
    subtitle: 'Roll the dice up to {count} times a day to reveal free premium models.',
    rollsToday: "Today's rolls",
    rollDice: 'Roll dice',
    rolling: 'Rolling...',
    comeBack: 'Back tomorrow',
    unlock: 'Review to unlock',
    unlockHint: 'Leave your review and unlock your last roll of the day.',
    secret: 'Secret model',
    rotate: 'Gifts rotate every 24 hours',
    viewAll: 'View all gifts',
    loading: 'Loading gifts...',
    errorLoading: 'Error loading daily gifts. Please try again.',
    errorRoll: 'The dice could not be rolled. Please try again.',
    retry: 'Retry',
  },
};

// Celdas (fila / columna) de los puntos de cada cara del dado
const DICE_FACES = [
  ['2 / 2'],
  ['1 / 1', '3 / 3'],
  ['1 / 1', '2 / 2', '3 / 3'],
  ['1 / 1', '1 / 3', '3 / 1', '3 / 3'],
  ['1 / 1', '1 / 3', '2 / 2', '3 / 1', '3 / 3'],
  ['1 / 1', '1 / 3', '2 / 1', '2 / 3', '3 / 1', '3 / 3'],
];

const SECRET_CARDS = 30;
const UPLOAD_BASE = process.env.NEXT_PUBLIC_UPLOADS_BASE || 'http://localhost:3001/uploads';

const imgUrl = (rel) => {
  if (!rel) return '';
  return `${UPLOAD_BASE}/${String(rel).trim().replace(/\\/g, '/').replace(/^\/+/, '')}`;
};

const toCardItem = (a, isEn) => {
  const tagsEs = Array.isArray(a.tagsEs) ? a.tagsEs : (Array.isArray(a.tags) ? a.tags : []);
  const tagsEn = Array.isArray(a.tagsEn) ? a.tagsEn : tagsEs;
  const images = (Array.isArray(a.images) ? a.images : []).map(imgUrl);
  return {
    id: a.id,
    slug: a.slug,
    isEn,
    detailUrl: isEn ? `/en/asset/${a.slug}` : `/asset/${a.slug}`,
    title: isEn ? (a.titleEn || a.title) : (a.title || a.titleEn),
    description: a.description,
    descriptionEn: a.descriptionEn,
    chips: isEn ? tagsEn : tagsEs,
    thumb: images[0] || '/placeholder.svg',
    images,
    category: a.category,
    isPremium: !!a.isPremium,
    titleEn: a.titleEn,
    titleEs: a.title,
    chipsEs: tagsEs,
    chipsEn: tagsEn,
    tagSlugs: tagsEs,
    categoryEn: a.categoryEn,
    categories: Array.isArray(a.categories) ? a.categories : [],
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    archiveSizeB: a.archiveSizeB,
    fileSizeB: a.fileSizeB,
  };
};

const shortTitle = (title) => {
  const clean = String(title || '-').replace(/^\s*STL\s*-\s*/i, '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

const FreebiesMagnet = () => {
  const router = useRouter();
  const token = useStore((s) => s.token);
  const hydrated = useStore((s) => s.hydrated);
  const isEn = useResolvedLanguage() === 'en';
  const t = TRANSLATIONS[isEn ? 'en' : 'es'];

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [rollError, setRollError] = useState(false);
  const [rollsUsed, setRollsUsed] = useState(0);
  const [maxRolls, setMaxRolls] = useState(3);
  const [rolling, setRolling] = useState(false);
  const [hasReview, setHasReview] = useState(true);
  const [reviewRequired, setReviewRequired] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [modalAsset, setModalAsset] = useState(null);

  useEffect(() => {
    if (!hydrated || token) return;
    const prefix = isEn ? '/en' : '';
    router.replace(`${prefix}/login?returnTo=${encodeURIComponent(`${prefix}/freebies`)}`);
  }, [hydrated, token, router, isEn]);

  const loadFreebies = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const http = new HttpService();
      const [assetsRes, rollsRes] = await Promise.all([
        http.getData('/assets/search?plan=free&pageIndex=0&pageSize=100'),
        http.getData('/me/freebie-rolls'),
      ]);
      setItems(Array.isArray(assetsRes.data?.items) ? assetsRes.data.items : []);
      const rolls = rollsRes?.data;
      if (rolls) {
        if (typeof rolls.rollsUsed === 'number') setRollsUsed(rolls.rollsUsed);
        if (typeof rolls.maxRolls === 'number') setMaxRolls(rolls.maxRolls);
        setHasReview(rolls.hasReview !== false);
        setReviewRequired(rolls.reviewRequired === true);
      }
    } catch (err) {
      console.error('Error fetching freebies game state:', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) loadFreebies();
  }, [token, loadFreebies]);

  // Modelos revelados, con la tirada más reciente primero (mismo reparto que /freebies)
  const revealed = useMemo(() => {
    const size = Math.floor(items.length / maxRolls);
    const out = [];
    for (let i = Math.min(rollsUsed, maxRolls) - 1; i >= 0; i--) {
      const end = i === maxRolls - 1 ? items.length : (i + 1) * size;
      out.push(...items.slice(i * size, end));
    }
    return out.map((a) => toCardItem(a, isEn));
  }, [items, rollsUsed, maxRolls, isEn]);

  const cards = useMemo(() => {
    if (revealed.length) return revealed.map((asset) => ({ key: `a${asset.id}`, asset }));
    if (rollsUsed > 0) return [];
    return Array.from({ length: SECRET_CARDS }, (_, i) => ({ key: `s${i}`, asset: null }));
  }, [revealed, rollsUsed]);

  const ready = hydrated && !!token && !loading && !error;

  const { trackRef, stageRef, setCardEl } = useMagnet(cards, ready);

  const scrollToStart = () => {
    const track = trackRef.current;
    if (!track) return;
    const top = parseFloat(track.style.getPropertyValue('--magnet-top')) || 0;
    window.scrollTo({ top: window.scrollY + track.getBoundingClientRect().top - top, behavior: 'smooth' });
  };

  const handleRoll = async () => {
    if (rollsUsed >= maxRolls || rolling) return;
    if (reviewRequired) {
      setReviewOpen(true);
      return;
    }
    setRolling(true);
    setRollError(false);
    try {
      const http = new HttpService();
      const [res] = await Promise.all([
        http.postData('/me/freebie-rolls/roll', {}),
        new Promise((resolve) => { setTimeout(resolve, 1200); }),
      ]);
      const data = res?.data;
      const nextUsed = typeof data?.rollsUsed === 'number' ? data.rollsUsed : Math.min(maxRolls, rollsUsed + 1);
      const nextMax = typeof data?.maxRolls === 'number' ? data.maxRolls : maxRolls;
      setRollsUsed(nextUsed);
      setMaxRolls(nextMax);
      setReviewRequired(!hasReview && nextMax >= 2 && nextUsed === nextMax - 1);
      scrollToStart();
    } catch (err) {
      if (err?.response?.data?.code === 'REVIEW_REQUIRED') {
        setHasReview(false);
        setReviewRequired(true);
        setReviewOpen(true);
        return;
      }
      console.error('Error rolling dice:', err);
      setRollError(true);
    } finally {
      setRolling(false);
    }
  };

  const handleReviewSubmitted = () => {
    markReviewDone();
    setHasReview(true);
    setReviewRequired(false);
  };

  const stepAsset = (delta) => {
    const idx = revealed.findIndex((a) => a.id === modalAsset?.id);
    if (idx < 0) return;
    setModalAsset(revealed[(idx + delta + revealed.length) % revealed.length]);
  };

  const rollsLeft = Math.max(0, maxRolls - rollsUsed);
  const face = rollsUsed > 0 ? ((rollsUsed - 1) % 6) + 1 : 0;

  let buttonLabel = t.rollDice;
  if (rolling) buttonLabel = t.rolling;
  else if (!rollsLeft) buttonLabel = t.comeBack;
  else if (reviewRequired) buttonLabel = t.unlock;

  return (
    <div className="freebies-magnet">
      <header className="magnet-header">
        <h1>{t.title}</h1>
        <p>{t.subtitle.replace('{count}', String(maxRolls))}</p>
      </header>

      {error && (
        <div className="magnet-status" role="alert">
          <p>{t.errorLoading}</p>
          <button type="button" onClick={loadFreebies}>{t.retry}</button>
        </div>
      )}

      {!ready && !error && (
        <div className="magnet-status">
          <div className="magnet-spinner" />
          <p>{t.loading}</p>
        </div>
      )}

      {ready && (
        <>
          <div className="magnet-track" ref={trackRef}>
            <div className="magnet-stage" ref={stageRef}>
              <div className="magnet-core">
                <span className="core-label">{t.rollsToday}</span>
                <span className="core-count" aria-live="polite">{rollsLeft} / {maxRolls}</span>
                <div className="dice-scene" aria-hidden="true">
                  <div className={`dice dice--${face}${rolling ? ' dice--rolling' : ''}`}>
                    {DICE_FACES.map((dots, i) => (
                      <div className={`dice-face dice-face--${i + 1}`} key={dots.length}>
                        {dots.map((area) => <span key={area} style={{ gridArea: area }} />)}
                      </div>
                    ))}
                  </div>
                </div>
                <button type="button" className="core-button" onClick={handleRoll} disabled={!rollsLeft || rolling}>
                  {buttonLabel}
                </button>
                {rollError && <span className="core-note core-note--error" role="alert">{t.errorRoll}</span>}
                {!rollError && reviewRequired && rollsLeft > 0 && <span className="core-note">{t.unlockHint}</span>}
              </div>

              {cards.map(({ key, asset }, index) => (
                <div
                  className="magnet-card"
                  key={key}
                  ref={(el) => setCardEl(key, el)}
                >
                  {asset ? (
                    <button type="button" className="magnet-card__body" {...modelCardProps(asset.id, 'freebies', index + 1)} onClick={() => setModalAsset(asset)}>
                      <span className="magnet-card__image">
                        <CardImageSlider
                          images={asset.images}
                          fallback={asset.thumb}
                          alt=""
                          sizes="360px"
                          enabled={false}
                          isAdult={isAssetNSFW(asset)}
                        />
                      </span>
                      <span className="magnet-card__title">{shortTitle(asset.title)}</span>
                    </button>
                  ) : (
                    <div className="magnet-card__body magnet-card__body--secret">
                      <span className="magnet-card__mark" aria-hidden="true">?</span>
                      <span className="magnet-card__title">{t.secret}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="magnet-footer">
            <span>{t.rotate}</span>
            <Link href={isEn ? '/en/freebies' : '/freebies'}>{t.viewAll}</Link>
          </div>
        </>
      )}

      <ReviewPromptModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onSubmitted={handleReviewSubmitted}
        isEn={isEn}
        subtitle={t.unlockHint}
      />

      <AssetModal
        open={!!modalAsset}
        onClose={() => setModalAsset(null)}
        asset={modalAsset}
        descriptionLimit={200}
        onPrev={revealed.length > 1 ? () => stepAsset(-1) : undefined}
        onNext={revealed.length > 1 ? () => stepAsset(1) : undefined}
      />
    </div>
  );
};

export default FreebiesMagnet;
