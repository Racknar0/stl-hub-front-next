// La lista virtualizada desmonta y vuelve a montar tarjetas durante el scroll.
// Solo se cuenta una impresión por modelo y superficie en una ventana de 5 min.
export function createModelSignals(track) {
  const seen = new Map();
  const visible = new Map();
  const views = [];
  let observer;
  let idleUntil = 0;
  let started = null;

  function impression(node) {
    const { modelId, surface, position, reason } = node.dataset;
    const key = surface + ':' + modelId;
    if (Date.now() < (seen.get(key) || 0)) return;
    seen.delete(key);
    seen.set(key, Date.now() + 300000);
    if (seen.size > 1000) seen.delete(seen.keys().next().value);
    track('model_impression', { assetId: Number(modelId), surface, position: Number(position), reason });
  }

  function refreshCard(node) {
    clearTimeout(visible.get(node));
    if (document.hidden || views.at(-1)?.surface === 'modal') return;
    visible.set(node, setTimeout(() => {
      if (!document.hidden && node.isConnected && !document.body.classList.contains('modal-open')) {
        impression(node);
      }
    }, 800));
  }

  function forgetCard(node) {
    clearTimeout(visible.get(node));
    visible.delete(node);
    if (!visible.size) document.removeEventListener('visibilitychange', refreshVisible);
  }

  function refreshVisible() {
    visible.forEach((_, node) => refreshCard(node));
  }

  // Un único observador incluso si la página tiene cientos de tarjetas.
  function observe(node) {
    if (!node || typeof IntersectionObserver === 'undefined') return;
    observer ??= new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < 0.5 || !target.isConnected) {
          forgetCard(target);
          continue;
        }
        if (!visible.size) document.addEventListener('visibilitychange', refreshVisible);
        if (!visible.has(target)) visible.set(target, null);
        refreshCard(target);
      }
    }, { threshold: 0.5 });
    observer.observe(node);
    // React 19 ejecuta esta limpieza al desmontar la referencia.
    return () => {
      observer.unobserve(node);
      forgetCard(node);
    };
  }

  function click(event) {
    const node = event.currentTarget;
    const { modelId, surface, position, reason } = node.dataset;
    const assetId = Number(modelId);
    if (event.target.closest('.chip--link')) return;
    if (event.target.closest('.card-image-slider-nav')) {
      track('gallery_interaction', { assetId, surface, reason: 'slide' });
      return;
    }
    // Una apertura rápida también confirma que el usuario vio la tarjeta.
    impression(node);
    const name = surface === 'related' ? 'related_model_click'
      : surface === 'search' ? 'search_result_click' : 'model_click';
    track(name, { assetId, surface, position: Number(position), reason });
  }

  function cardProps(id, surface, position, reason) {
    if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) return {};
    return {
      ref: observe, onClickCapture: click,
      'data-model-id': id, 'data-surface': surface, 'data-position': position, 'data-reason': reason,
    };
  }

  // Se contabiliza solo la vista superior. Al abrir un modelo relacionado
  // se pausa la ficha de fondo. Se descuentan pausas tras 30 s sin actividad.
  function activity() {
    const now = performance.now();
    if (started === null || document.hidden) return;
    if (now > idleUntil) started += now - idleUntil;
    idleUntil = now + 30000;
  }

  function pause() {
    const view = views.at(-1);
    if (!view || started === null) return;
    const durationMs = Math.round(Math.min(performance.now(), idleUntil) - started);
    started = null;
    if (durationMs >= 500) track('model_active_time', { ...view.context, durationMs });
  }

  function resume() {
    const view = views.at(-1);
    if (!view || started !== null || document.hidden) return;
    if (!view.seen) {
      track('model_view', view.context);
      view.seen = true;
    }
    started = performance.now();
    idleUntil = started + 30000;
  }

  function visibility() {
    if (document.hidden) pause();
    else resume();
  }

  function openView(id, surface) {
    if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) return;
    const view = { surface, context: { assetId: Number(id), surface } };
    pause();
    views.push(view);
    refreshVisible();
    const actions = ['pointerdown', 'keydown', 'scroll'];
    if (views.length === 1) {
      document.addEventListener('visibilitychange', visibility, true);
      window.addEventListener('pagehide', pause, true);
      window.addEventListener('pageshow', resume);
      actions.forEach((event) => window.addEventListener(event, activity, { passive: true, capture: true }));
    }
    resume();
    return () => {
      if (views.at(-1) === view) pause();
      const index = views.indexOf(view);
      if (index < 0) return;
      views.splice(index, 1);
      refreshVisible();
      if (views.length) return resume();
      document.removeEventListener('visibilitychange', visibility, true);
      window.removeEventListener('pagehide', pause, true);
      window.removeEventListener('pageshow', resume);
      actions.forEach((event) => window.removeEventListener(event, activity, true));
    };
  }

  return { cardProps, openView };
}
