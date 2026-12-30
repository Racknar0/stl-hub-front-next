import test from 'node:test';
import assert from 'node:assert/strict';
import { readPlanModel, readPlanCovers } from '../src/helpers/planPreview.mjs';

const asset = {
  status: 'PUBLISHED', slug: 'dragon-3d', title: 'STL - Dragón', titleEn: 'STL - Dragon',
  images: ['images/dragon/foto.webp'], megaLink: 'private',
};
const base = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/$/, '');

test('La vista de planes solo recibe título localizado y portada', () => {
  assert.deepEqual(readPlanModel(asset, asset.slug, true), {
    title: 'Dragon', image: `${base}/images/dragon/foto.webp`,
  });
  assert.equal(readPlanModel(asset, asset.slug, false).title, 'Dragón');
  assert.equal(readPlanModel(asset, 'otro', false), null);
  for (const change of [{ status: 'DRAFT' }, { unpublished: true }, { __nsfw_restricted: true }, { images: [] }]) {
    assert.equal(readPlanModel({ ...asset, ...change }, asset.slug, false, true), null);
  }
});

test('Las fichas restringidas nunca aparecen en el collage ni sin autorización explícita', () => {
  const adult = { ...asset, categories: [{ slug: 'adult' }] };
  assert.equal(readPlanModel(adult, asset.slug, false), null);
  assert.equal(readPlanModel(adult, asset.slug, false, true).title, 'Dragón');
  assert.deepEqual(readPlanCovers([adult]), []);
});

test('El collage admite hasta cuatro portadas diferentes y evita rutas inválidas', () => {
  const items = ['a.jpg', '/uploads/a.jpg', 'b.png', 'c.webp', 'd.avif', 'e.jpg']
    .map(image => ({ images: [image] }));
  assert.deepEqual(readPlanCovers(items), ['a.jpg', 'b.png', 'c.webp', 'd.avif'].map(name => `${base}/${name}`));
  assert.deepEqual(readPlanCovers([{ images: ['../x.png'] }, { images: ['x.zip'] }, null]), []);
  assert.deepEqual(readPlanCovers(null), []);
});
