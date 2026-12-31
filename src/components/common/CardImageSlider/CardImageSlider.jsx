'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { catalogCover, isCatalogWebp } from '@/helpers/catalogImage.mjs';
import { HOME_CARD_IMAGE_SLIDER_ENABLED } from '../../../helpers/featureFlags';
import { useNSFW } from '../../../hooks/useNSFW';
import './CardImageSlider.scss';

import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';


const normalizeImages = (images, fallback) => {
  const list = Array.isArray(images) ? images : [];
  const cleaned = list
    .map((x) => (typeof x === 'string' ? x.trim() : ''))
    .filter(Boolean);

  if (cleaned.length > 0) return cleaned;

  if (typeof fallback === 'string' && fallback.trim()) return [fallback.trim()];

  return ['/placeholder.svg'];
};

const usePrefersReducedMotion = () => {
  const [prefers, setPrefers] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefers(!!mql.matches);
    onChange();

    if (mql.addEventListener) {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }

    // Safari < 14
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  return prefers;
};

function CardPhoto({ src, cover, alt, sizes, className, applyBlur, priority }) {
  const [failedCover, setFailedCover] = useState(null);
  const thumbnail = cover && failedCover !== cover ? encodeURI(cover) : null;
  const photo = encodeURI(src);
  const direct = isCatalogWebp(src);

  // La portada mide 240 × 375 CSS px. Con zoom o alta densidad se sirve el
  // original. El navegador elige la misma URL para la foto y su fondo.
  function renderImage(background) {
    const eager = !background && priority;
    const image = (
      <Image
        src={photo}
        alt={background ? '' : alt}
        fill
        sizes={background ? '10px' : sizes}
        unoptimized={direct}
        className={background ? 'card-image-slider-bg-blur'
          : `${className} ${applyBlur ? 'card-image-slider-img nsfw-blur' : 'card-image-slider-img-contain'}`}
        priority={eager && !thumbnail}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        onError={thumbnail && !background ? () => setFailedCover(cover) : undefined}
      />
    );
    if (!thumbnail) return image;
    return (
      <picture style={{ position: 'absolute', inset: 0 }}>
        <source media="(max-resolution: 1dppx)" srcSet={thumbnail} />
        {image}
      </picture>
    );
  }

  return (
    <>
      {!applyBlur && renderImage(true)}
      {renderImage(false)}
    </>
  );
}

const CardImageSlider = ({
  images,
  fallback,
  alt = 'asset',
  enabled,
  sizes,
  className = 'card-image-slider-img',
  isAdult = false,
  priority = false,
  useThumbnail = false,
}) => {
  const instanceId = useId().replace(/:/g, '');
  const prefersReducedMotion = usePrefersReducedMotion();
  const isEnabled = (enabled ?? HOME_CARD_IMAGE_SLIDER_ENABLED) && !prefersReducedMotion;
  const { isConfirmed } = useNSFW();
  const applyBlur = isAdult && !isConfirmed;

  const list = useMemo(() => normalizeImages(images, fallback), [images, fallback]);

  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  // Índice inicial / reseteo
  useEffect(() => {
    if (!isEnabled || list.length <= 1) {
      setIndex(0);
      return;
    }
    setIndex((prev) => (prev >= 0 && prev < list.length ? prev : 0));
  }, [isEnabled, list.length]);

  const cover = useThumbnail ? catalogCover(list) : null;
  const photoProps = { alt, sizes, className, applyBlur, priority };

  const handleMouseEnter = () => setIsHovered(true);
  const handleMouseLeave = () => {
    setIsHovered(false);
    setIndex(0);
  };

  if (!isEnabled || list.length <= 1 || !isHovered) {
    return (
      <div 
        className="card-image-slider-root single-image" 
        aria-label="Imagen"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <CardPhoto src={list[0]} cover={cover} {...photoProps} />
        {applyBlur && (
          <div className="nsfw-badge">
            <span className="nsfw-icon">🔞</span> NSFW
          </div>
        )}
      </div>
    );
  }

  const prevClass = `card-image-slider__prev-${instanceId}`;
  const nextClass = `card-image-slider__next-${instanceId}`;
  const onNavPointerDown = (e) => {
    // Evita que el click de las flechas dispare el onClick del card.
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div 
      className="card-image-slider-root" 
      aria-label="Galería de imágenes"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Swiper
        className="card-image-slider-swiper"
        modules={[Navigation, Autoplay]}
        navigation={{
          prevEl: `.${prevClass}`,
          nextEl: `.${nextClass}`,
        }}
        autoplay={{
          delay: 1800,
          disableOnInteraction: false,
          pauseOnMouseEnter: false,
        }}
        slidesPerView={1}
        observer
        observeParents
        loop
        nested
        speed={520}
        initialSlide={index}
        onSlideChange={(swiper) => setIndex(swiper.realIndex ?? 0)}
      >
        {list.map((imgSrc, idx) => {
          return (
            <SwiperSlide key={`${idx}-${imgSrc}`}>
              <div className="card-image-slider-slide">
                <CardPhoto src={imgSrc} cover={idx === 0 ? cover : null} {...photoProps} />
              </div>
            </SwiperSlide>
          );
        })}

        {applyBlur && (
          <div className="nsfw-badge">
            <span className="nsfw-icon">🔞</span> NSFW
          </div>
        )}

        <button
          type="button"
          className={`card-image-slider-nav card-image-slider-nav--prev ${prevClass}`}
          aria-label="Imagen anterior"
          onPointerDown={onNavPointerDown}
          onClick={(e) => e.stopPropagation()}
        >
          ‹
        </button>
        <button
          type="button"
          className={`card-image-slider-nav card-image-slider-nav--next ${nextClass}`}
          aria-label="Imagen siguiente"
          onPointerDown={onNavPointerDown}
          onClick={(e) => e.stopPropagation()}
        >
          ›
        </button>
      </Swiper>
    </div>
  );
};

export default CardImageSlider;
