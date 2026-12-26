// Distribución de las cards alrededor del centro anclado (el "imán").
// Funciones puras: reciben medidas y scroll, devuelven posiciones.

const pseudoRandom = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

// Margen entre las cards y el principio o el final del tablero.
const EDGE = 12;

/** Medidas del tablero según el tamaño del escenario (solo se usa desde 1280 px de ancho). */
export function getMetrics(width, height) {
  const radius = Math.min(172, Math.max(128, Math.min(width * 0.13, height * 0.23)));
  const pad = 12;
  const beside = width / 2 - radius - pad - 4; // hueco libre a cada lado del círculo
  // Tamaño de card: el doble del que daría un tablero de columnas de 150-200 px.
  const baseCols = 2 * Math.round(width / Math.min(200, Math.max(150, width / 9)) / 2);
  const baseGap = (width - 16) / (baseCols + 0.1);
  const baseW = Math.max(baseGap * 0.66, Math.min(baseGap * 0.78, beside / (baseCols / 2) - pad));
  const cardW = 2 * Math.round(baseW);
  const cardH = Math.round(cardW * 1.1);
  // Siempre un número par de columnas: así ninguna card cae justo en el eje del centro.
  const cols = 2 * Math.max(1, Math.floor(beside / (cardW + pad)));
  const gap = (width - 16) / (cols + 0.1);
  return { width, height, radius, cols, gap, pad, cardW, cardH, rowH: (cardH + pad) * 1.08 };
}

/** Posición "de reposo" de cada card, sin imán: filas intercaladas con un leve desorden. */
export function getHomes(count, m) {
  const jitter = m.gap * 0.14;
  const firstRow = m.cardH / 2 + EDGE + jitter / 2;
  const homes = [];
  for (let i = 0; i < count; i++) {
    const col = i % m.cols;
    const row = Math.floor(i / m.cols);
    homes.push({
      x: m.width / 2 + (col - (m.cols - 1) / 2) * m.gap + ((row % 2 ? 1 : -1) * m.gap) / 5 + (pseudoRandom(i + 50) - 0.5) * jitter,
      y: firstRow + row * m.rowH + (pseudoRandom(i + 90) - 0.5) * jitter,
    });
  }
  const rows = Math.ceil(count / m.cols);
  const contentHeight = Math.max(m.height, firstRow + Math.max(0, rows - 1) * m.rowH + m.cardH / 2 + EDGE + jitter / 2);
  return { homes, contentHeight };
}

/**
 * Posiciones en pantalla para un scroll dado. El centro empuja las cards hacia
 * fuera y luego se separan entre ellas hasta que ninguna se monta sobre otra.
 * Ninguna sale del tablero: así la primera y la última fila siempre se pueden ver.
 */
export function getTargets(homes, scroll, m, contentHeight) {
  const cx = m.width / 2;
  const cy = m.height / 2;
  const reach = m.radius + Math.max(m.cardW, m.cardH) * 0.5;
  const { pad } = m;
  const needX = m.cardW + pad;
  const needY = m.cardH + pad;
  const halfW = m.cardW / 2;
  const halfH = m.cardH / 2;
  const ring = m.radius + pad;
  const margin = m.height * 0.5;
  const minY = halfH + EDGE - scroll;
  const maxY = contentHeight - scroll - halfH - EDGE;

  const active = [];
  homes.forEach((home, index) => {
    const y = home.y - scroll;
    if (y < -margin || y > m.height + margin) return;
    const dx = home.x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    // Empuje que conserva el área: abre el hueco sin aplastar a las vecinas.
    const pushed = Math.sqrt(d * d + reach * reach);
    active.push({ index, x: cx + (dx / d) * pushed, y: cy + (dy / d) * pushed });
  });

  for (let pass = 0; pass < 120; pass++) {
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const ox = needX - Math.abs(dx);
        const oy = needY - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        // Se prefiere mover en vertical: a los lados el círculo y el borde no dejan sitio.
        if (ox * 3 < oy) {
          const s = (dx < 0 ? -1 : 1) * ox * 0.5;
          a.x -= s;
          b.x += s;
        } else {
          const s = (dy < 0 ? -1 : 1) * oy * 0.5;
          a.y -= s;
          b.y += s;
        }
      }
    }
    active.forEach((c) => {
      c.x = Math.max(halfW + 4, Math.min(m.width - halfW - 4, c.x));
      // Punto del rectángulo más cercano al centro: no puede entrar en el círculo.
      const nx = Math.max(c.x - halfW, Math.min(cx, c.x + halfW)) - cx;
      const ny = Math.max(c.y - halfH, Math.min(cy, c.y + halfH)) - cy;
      const d = Math.hypot(nx, ny);
      if (d >= ring) return;
      const vx = d > 1 ? nx / d : (c.x < cx ? -1 : 1);
      const vy = d > 1 ? ny / d : 0;
      c.x += vx * (ring - d);
      c.y += vy * (ring - d);
    });
    active.forEach((c) => { c.y = Math.max(minY, Math.min(maxY, c.y)); });
  }
  return active;
}
