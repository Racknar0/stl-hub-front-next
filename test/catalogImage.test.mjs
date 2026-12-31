import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogCover, isCatalogWebp } from '../src/helpers/catalogImage.mjs';

const base = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/$/, '');
const folder = base + '/images/stl---pieza';
const first = folder + '/1780893706567_0.webp';
const second = folder + '/1780893706588_1.webp';

test('una portada normal puede usar la miniatura ya creada en su carpeta', () => {
  assert.equal(isCatalogWebp(first), true);
  assert.equal(catalogCover([first, second]), folder + '/thumbs/thumb_1.webp');
});

test('se respeta la foto elegida tras reordenar, reemplazar o editar el lote', () => {
  for (const list of [[second, first], [first, folder + '/1780993706567_0.webp'],
    [folder + '/1780893706567_0_qr-limpio-20261130.webp'], [folder + '/portada.webp']]) {
    assert.equal(catalogCover(list), null);
    assert.equal(isCatalogWebp(list[0]), true);
  }
});

test('no se generan miniaturas ni se desactiva la optimización para otras rutas', () => {
  for (const src of [null, undefined, '', '/placeholder.svg', first + '?v=1',
    'https://example.org/uploads/images/modelo/1780893706567_0.webp',
    base + '/images/../1780893706567_0.webp', folder + '/archivo.jpg']) {
    assert.equal(isCatalogWebp(src), false);
    assert.equal(catalogCover([src]), null);
  }
  assert.equal(catalogCover([]), null);
});
