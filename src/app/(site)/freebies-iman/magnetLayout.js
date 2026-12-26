// Distribución de las cards alrededor del centro anclado (el "imán").
// Funciones puras: reciben medidas y scroll, devuelven posiciones.

const pseudoRandom = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Medidas del tablero según el tamaño del escenario. */
export function getMetrics(width, height) {
  const mobile = width < 640;
  const radius = mobile
    ? Math.min(92, width * 0.235)
    : Math.min(172, Math.max(128, Math.min(width * 0.13, height * 0.23)));
  const pad = mobile ? 6 : 12;
  // Conservamos las proporciones originales del tablero para calcular el tamaño al doble.
  const target = mobile ? 92 : Math.min(200, Math.max(150, width / 9));
  const baseCols = Math.max(4, 2 * Math.round(width / target / 2));
  const baseGap = (width - 16) / (baseCols + 0.1);
  const side = (width / 2 - radius - pad - 4) / (baseCols / 2) - pad;
  const baseW = Math.round(mobile ? baseGap * 0.78 : Math.max(baseGap * 0.66, Math.min(baseGap * 0.78, side)));
  const cardW = 2 * baseW;
  const cardH = 2 * Math.round(baseW * 1.1);
  // Dos grupos simétricos. En móvil queda una columna a cada lado del dado.
  const cols = 2 * Math.max(1, Math.floor((width / 2 - radius - pad - 4) / (cardW + pad)));
  const rowH = cardH + 3 * pad;
  return { width, height, mobile, radius, cols, pad, cardW, cardH, rowH };
}

/** Cada fila reserva el alto completo para que no se solapen durante el desplazamiento. */
export function getHomes(count, m) {
  const homes = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / m.cols);
    const col = i % m.cols;
    return {
      col,
      stagger: (row % 2 ? 0.45 : -0.45) + (pseudoRandom(i + 50) - 0.5) * 0.5,
      x: (col + 0.5) * m.width / m.cols,
      y: (row + 0.5) * m.rowH + (pseudoRandom(i + 90) - 0.5) * m.pad,
    };
  });
  return { homes, contentHeight: Math.ceil(count / m.cols) * m.rowH };
}

/** El imán abre espacio hacia los lados según la distancia de cada fila al dado. */
export function getTargets(homes, scroll, m) {
  const cx = m.width / 2;
  const cy = m.height / 2;
  const ring = m.radius + m.pad;
  const halfCols = m.cols / 2;
  const active = [];
  homes.forEach((home, index) => {
    const y = home.y - scroll;
    if (y < -cy || y > m.height + cy) return;
    // Usar la misma sección del círculo para toda la fila, incluyendo su variación vertical.
    const rowY = (Math.floor(index / m.cols) + 0.5) * m.rowH - scroll;
    const dy = Math.max(0, Math.abs(rowY - cy) - (m.cardH + m.pad) / 2);
    const inset = Math.sqrt(Math.max(0, ring * ring - dy * dy));
    const gap = (cx - inset - 4) / halfCols;
    // Solo si no caben a tamaño completo al pasar junto al dado, se ajustan temporalmente.
    const w = Math.min(m.cardW, gap - m.pad);
    const scale = w / m.cardW;
    const offset = home.col - (m.cols - 1) / 2;
    const x = cx + Math.sign(offset) * inset + offset * gap + home.stagger * (gap - w - m.pad) / 2;
    active.push({ index, x, y, scale });
  });
  return active;
}
