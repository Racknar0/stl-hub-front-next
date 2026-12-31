// Los WebP del catálogo ya se procesan al subirlos. Sus rutas públicas no
// dependen de que Next termine de leer la caché de imágenes al arrancar.
const uploads = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/$/, '');

export function isCatalogWebp(src) {
  if (typeof src !== 'string' || !src.startsWith(`${uploads}/images/`)) return false;
  const path = src.slice(uploads.length);
  return /^\/images\/[^/?#]+\/[^/?#]+\.webp$/i.test(path) && !path.includes('/../');
}

export function catalogCover(images) {
  const first = images?.[0];
  // La miniatura pertenece a la primera foto del lote. Si se reordenaron,
  // se editaron o se añadieron lotes, respetar la portada actual.
  if (!isCatalogWebp(first) || !/\/\d{13}_0\.webp$/.test(first)) return null;
  if (images.some((src, i) => i > 0 && /\/\d{13}_0[_.]/.test(src))) return null;
  return first.slice(0, first.lastIndexOf('/') + 1) + 'thumbs/thumb_1.webp';
}
