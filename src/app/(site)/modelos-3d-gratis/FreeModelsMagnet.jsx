'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { modelCardProps } from '@/hooks/useModelView';
import CardImageSlider from '@/components/common/CardImageSlider/CardImageSlider';
import { isAssetNSFW } from '@/helpers/nsfwHelper';
import useMagnet from '../freebies/useMagnet';
import '../freebies/FreebiesMagnet.scss';

const TEXTS = {
  es: {
    label: 'Regalos de hoy',
    guestTitle: '¿Quieres más modelos gratis?',
    guestButton: 'Inicia sesión',
    guestNote: 'y descarga más regalos cada día',
    userTitle: 'Hay más regalos esperándote',
    userButton: 'Lanzar dado',
    userNote: 'y desbloquea más modelos gratis',
  },
  en: {
    label: "Today's gifts",
    guestTitle: 'Want more free models?',
    guestButton: 'Log in',
    guestNote: 'and download more gifts every day',
    userTitle: 'More gifts are waiting for you',
    userButton: 'Roll dice',
    userNote: 'and unlock more free models',
  },
};

const shortTitle = (title) => {
  const clean = String(title || '-').replace(/^\s*STL\s*-\s*/i, '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

/** Cards alrededor de un centro anclado que invita a iniciar sesión (o a jugar, si ya hay sesión). */
export default function FreeModelsMagnet({ items, isEn, loggedIn, ctaHref, onOpen }) {
  const t = TEXTS[isEn ? 'en' : 'es'];
  const cards = useMemo(() => items.map((asset) => ({ key: `a${asset.id}`, asset })), [items]);
  const { trackRef, stageRef, setCardEl } = useMagnet(cards, cards.length > 0);

  // Enlace real a la ficha; un clic normal abre el detalle sin salir de la página.
  const handleClick = (event, asset) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(asset);
  };

  return (
    <div className="freebies-magnet">
      <div className="magnet-track" ref={trackRef}>
        <div className="magnet-stage" ref={stageRef}>
          <div className="magnet-core">
            <span className="core-label">{t.label}</span>
            <strong className="core-title">{loggedIn ? t.userTitle : t.guestTitle}</strong>
            <Link href={ctaHref} className="core-button">{loggedIn ? t.userButton : t.guestButton}</Link>
            <span className="core-note">{loggedIn ? t.userNote : t.guestNote}</span>
          </div>

          {cards.map(({ key, asset }, index) => (
            <div className="magnet-card" key={key} ref={(el) => setCardEl(key, el)}>
              <Link
                href={asset.detailUrl}
                {...modelCardProps(asset.id, 'free_models', index + 1)}
                prefetch={false}
                className="magnet-card__body"
                onClick={(event) => handleClick(event, asset)}
              >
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
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
