'use client';

import { useEffect, useState } from 'react';
import { assetReturnTo } from '@/helpers/authReturn.mjs';
import { readPlanCovers, readPlanModel } from '@/helpers/planPreview.mjs';
import { useNSFW } from '@/hooks/useNSFW';
import HttpService from '@/services/HttpService';
import useStore from '@/store/useStore';

const http = new HttpService();

export default function usePlanPreview(assetPath, isEn, enabled = true) {
  const slug = assetReturnTo(assetPath)?.split('/').pop();
  const { isConfirmed } = useNSFW();
  const viewer = useStore(s => slug && isConfirmed && s.token ? s.userId : null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    // El collage es siempre público. La ficha privada requiere sesión y edad confirmada.
    const url = slug ? `/assets/slug/${slug}` : '/assets/top?limit=8';
    http.getRaw(url, {
      signal, silent: true, timeout: 6000,
      headers: viewer ? undefined : { Authorization: null },
    }).then(({ data }) => {
      if (signal.aborted) return;
      const model = slug ? readPlanModel(data, decodeURIComponent(slug), isEn, Boolean(viewer)) : null;
      setPreview({ slug, viewer, isEn, model, assetId: model ? data.id : null, covers: slug ? [] : readPlanCovers(data) });
    }).catch(() => {
      if (!signal.aborted) setPreview({ slug, viewer, isEn, model: null, covers: [] });
    });
    return () => controller.abort();
  }, [enabled, slug, viewer, isEn]);

  // Evita mostrar la ficha anterior al cambiar de modelo o salir de la cuenta.
  const current = enabled && preview && preview.slug === slug && preview.viewer === viewer && preview.isEn === isEn;
  return current
    ? { model: preview.model, assetId: preview.assetId, covers: preview.covers, loading: false }
    : { model: null, covers: [], loading: enabled };
}
