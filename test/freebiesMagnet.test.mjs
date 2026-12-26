import test from 'node:test';
import assert from 'node:assert/strict';
import { getHomes, getMetrics, getTargets } from '../src/app/(site)/freebies-iman/magnetLayout.js';

test('el tamaño de reposo duplica el ancho y el alto de las tarjetas originales', () => {
  for (const [width, height, w, h] of [[390, 630, 71, 78], [1280, 620, 108, 119], [1920, 870, 142, 156]]) {
    const m = getMetrics(width, height);
    assert.equal(m.cardW, w * 2);
    assert.equal(m.cardH, h * 2);
  }
});

test('las tarjetas se pueden ver completas y dejan libre el dado al hacer scroll', () => {
  for (const [width, height] of [[320, 480], [390, 630], [639, 500], [640, 540], [768, 900], [1024, 480], [1280, 620], [1440, 750], [1920, 870]]) {
    const m = getMetrics(width, height);
    const { homes, contentHeight } = getHomes(31, m);
    const visible = new Set();
    const max = contentHeight - height;
    for (let step = 0; step <= 180; step++) {
      const cards = getTargets(homes, max * step / 180, m);
      cards.forEach(({ x, y, scale, index }, i) => {
        const hw = m.cardW * scale / 2;
        const hh = m.cardH * scale / 2;
        assert.ok(scale > 0 && scale <= 1);
        assert.ok(x - hw >= 0 && x + hw <= width);
        const dx = Math.max(0, Math.abs(x - width / 2) - hw);
        const dy = Math.max(0, Math.abs(y - height / 2) - hh);
        assert.ok(Math.hypot(dx, dy) >= m.radius);
        if (y - hh >= 0 && y + hh <= height) visible.add(index);
        for (const other of cards.slice(i + 1)) {
          const sum = (scale + other.scale) / 2;
          assert.ok(Math.abs(x - other.x) >= m.cardW * sum || Math.abs(y - other.y) >= m.cardH * sum);
        }
      });
    }
    assert.equal(visible.size, homes.length);
  }
});
