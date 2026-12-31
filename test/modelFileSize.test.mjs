import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, modelFileSize } from '../src/helpers/modelFileSize.mjs';

test('La ficha y la oferta priorizan el archivo comprimido y admiten bytes serializados', () => {
  assert.equal(modelFileSize({ archiveSizeB: '1024', fileSizeB: 4096 }), 1024);
  assert.equal(modelFileSize({ archiveSizeB: '0', fileSizeB: '4096' }), 4096);
  assert.equal(modelFileSize({ fileSizeB: 2048n }), 2048);
  assert.equal(modelFileSize(null), null);
});

test('El peso desconocido se omite en la oferta y conserva N/A en la ficha', () => {
  for (const value of [null, undefined, '', '1 MB', true, 0, -1, 1.5, Infinity, '9007199254740993']) {
    assert.equal(modelFileSize({ archiveSizeB: value }), null);
    assert.equal(formatBytes(value), 'N/A');
    assert.equal(formatBytes(value, true), '');
  }
});

test('La ficha mantiene sus unidades y precisión', () => {
  assert.equal(formatBytes(1023), '1023 B');
  assert.equal(formatBytes('1024'), '1.00 KB');
  assert.equal(formatBytes(935 * 1024 ** 2 + 10486), '935.01 MB');
  assert.equal(formatBytes(1.5 * 1024 ** 3), '1.50 GB');
  assert.equal(formatBytes(1024 ** 4), '1.00 TB');
});

test('La oferta redondea desde 100 y quita los ceros decimales finales', () => {
  assert.equal(formatBytes(935 * 1024 ** 2 + 10486, true), '935 MB');
  assert.equal(formatBytes(100.5 * 1024 ** 2, true), '101 MB');
  assert.equal(formatBytes(99.25 * 1024 ** 2, true), '99.25 MB');
  assert.equal(formatBytes(1.5 * 1024 ** 3, true), '1.5 GB');
  assert.equal(formatBytes(1024, true), '1 KB');
});
