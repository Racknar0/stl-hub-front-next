import { isAssetNSFW } from './nsfwHelper.js';

function cover(asset, allowRestricted) {
  if (!asset || asset.unpublished || asset.__nsfw_restricted) return null;
  if (asset.status && asset.status !== 'PUBLISHED') return null;
  if (!allowRestricted && isAssetNSFW(asset)) return null;
  if (!Array.isArray(asset.images)) return null;

  const image = asset.images.find(value => typeof value === 'string' &&
    /\.(?:webp|avif|png|jpe?g|gif)$/i.test(value.trim().split(/[?#]/)[0]));
  if (!image) return null;
  const path = image.trim().replace(/\\/g, '/');
  if (/^https?:\/\//i.test(path)) return path;
  if (/^(?:\/\/|\w+:)/.test(path) || path.split('/').includes('..')) return null;
  const base = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/$/, '');
  return `${base}/${path.replace(/^\/+/, '').replace(/^uploads\//, '')}`;
}

// Solo se entrega a la vista el título y una portada de la ficha solicitada.
export function readPlanModel(asset, slug, isEn, allowRestricted = false) {
  if (!slug || asset?.slug !== slug || asset.status !== 'PUBLISHED') return null;
  const image = cover(asset, allowRestricted);
  const raw = isEn ? asset.titleEn || asset.title : asset.title || asset.titleEn;
  const title = typeof raw === 'string' ? raw.replace(/^\s*STL\s*[-–—]\s*/i, '').trim() : '';
  return image && title ? { title, image } : null;
}

export function readPlanCovers(items) {
  if (!Array.isArray(items)) return [];
  const images = items.map(item => cover(item, false)).filter(Boolean);
  return [...new Set(images)].slice(0, 4);
}
