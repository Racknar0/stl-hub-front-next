'use client';

import { useEffect } from 'react';
import { trackCommerce } from '@/helpers/commerce';
import { createModelSignals } from '@/helpers/modelSignals';

const signals = createModelSignals(trackCommerce);
export const modelCardProps = signals.cardProps;

export default function useModelView(assetId, surface) {
  useEffect(() => signals.openView(assetId, surface), [assetId, surface]);
}

export function trackSlide(assetId, surface, swiper) {
  if (!swiper.initialized || !assetId) return;
  trackCommerce('gallery_interaction', {
    assetId: Number(assetId), surface, position: swiper.realIndex + 1, reason: 'slide',
  });
}
