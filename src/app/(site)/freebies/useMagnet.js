import { useCallback, useEffect, useRef } from 'react';
import { getHomes, getMetrics, getTargets } from './magnetLayout';

/**
 * Motor del imán: el scroll decide los destinos y cada card se desliza hacia el suyo.
 * `cards` es una lista estable (memorizada) de objetos con `key`.
 */
export default function useMagnet(cards, ready) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const cardEls = useRef(new Map());
  const positions = useRef(new Map());

  const setCardEl = useCallback((key, el) => {
    if (el) cardEls.current.set(key, el);
    else cardEls.current.delete(key);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!ready || !track || !stage) return undefined;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pos = positions.current;
    let metrics = null;
    let homes = [];
    let contentHeight = 0;
    let targets = [];
    let stickyTop = 0;
    let lastScroll = null;
    let frame = 0;

    const keys = new Set(cards.map((c) => c.key));
    [...pos.keys()].forEach((k) => { if (!keys.has(k)) pos.delete(k); });

    const measure = () => {
      const header = document.querySelector('.app-header');
      stickyTop = header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
      track.style.setProperty('--magnet-top', `${stickyTop}px`);
      metrics = getMetrics(stage.clientWidth, stage.clientHeight);
      const layout = getHomes(cards.length, metrics);
      ({ homes, contentHeight } = layout);
      track.style.height = `${contentHeight}px`;
      stage.style.setProperty('--core-size', `${metrics.radius * 2}px`);
      stage.style.setProperty('--card-w', `${metrics.cardW}px`);
      stage.style.setProperty('--card-h', `${metrics.cardH}px`);
      lastScroll = null;
    };

    const tick = () => {
      frame = 0;
      const max = Math.max(0, track.offsetHeight - metrics.height);
      const scroll = Math.min(max, Math.max(0, stickyTop - track.getBoundingClientRect().top));

      if (scroll !== lastScroll) {
        lastScroll = scroll;
        targets = getTargets(homes, scroll, metrics, contentHeight);
        const active = new Set(targets.map((c) => c.index));
        cards.forEach((card, i) => {
          if (active.has(i)) return;
          const el = cardEls.current.get(card.key);
          if (el) el.style.visibility = 'hidden';
          pos.set(card.key, { x: homes[i].x, y: homes[i].y - scroll });
        });
      }

      let moving = false;
      targets.forEach((target) => {
        const { key } = cards[target.index];
        const el = cardEls.current.get(key);
        if (!el) return;
        // Las cards nuevas nacen en el centro y salen repelidas hacia su sitio
        const p = pos.get(key) || { x: metrics.width / 2, y: metrics.height / 2 };
        const ease = still ? 1 : 0.16;
        p.x += (target.x - p.x) * ease;
        p.y += (target.y - p.y) * ease;
        if (Math.abs(target.x - p.x) + Math.abs(target.y - p.y) > 0.3) moving = true;
        pos.set(key, p);
        el.style.visibility = 'visible';
        el.style.transform = `translate3d(${(p.x - metrics.cardW / 2).toFixed(1)}px, ${(p.y - metrics.cardH / 2).toFixed(1)}px, 0)`;
      });
      if (moving) frame = requestAnimationFrame(tick);
    };

    const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
    const remeasure = () => { measure(); wake(); };

    remeasure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(stage);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', remeasure);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', remeasure);
    };
  }, [cards, ready]);

  return { trackRef, stageRef, setCardEl };
}
