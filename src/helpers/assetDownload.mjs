function validLink(value) {
  if (typeof value !== 'string') return false;
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch { return false; }
}

// Cada intento tiene una única salida. MEGA controla la transferencia posterior.
export async function startAssetDownload({
  assetId, isPremium, access, hasSession, request, signal, sendGTMEvent, browser = window, resume = false,
  afterAuth = false,
}) {
  if (!resume) {
    try { signal('download_click', access); } catch { /* telemetría opcional */ }
  }
  if (!hasSession) return 'login_required';

  // Tras el alta, esperar la autorización para no abrir una pestaña vacía encima de Premium.
  function newTab() {
    try { return browser.open('about:blank', '_blank'); } catch { return null; }
  }
  let tab = afterAuth ? null : newTab();

  let opened = false;
  try {
    const { data } = await request();
    if (data?.ok === false || !validLink(data?.link)) return 'missing_link';

    try {
      if (afterAuth) tab = newTab();
      if (tab) {
        // Si el usuario cerró la pestaña, respetar esa decisión.
        if (tab.closed) return 'window_blocked';
        tab.opener = null;
        tab.location = data.link;
      } else {
        browser.location.assign(data.link);
      }
      opened = true;
    } catch { return 'window_blocked'; }
  } finally {
    if (tab && !opened) {
      try { tab.close(); } catch { /* ya cerrada */ }
    }
  }

  // Confirmamos la navegación al enlace, sin afirmar que se descargó el archivo.
  try { signal('download_opened', access); } catch { /* telemetría opcional */ }
  try {
    sendGTMEvent({
      event: 'download_started', asset_id: assetId, is_premium: isPremium, download_stage: 'link_opened',
    });
  } catch { /* Un fallo de GTM no debe cerrar el enlace entregado. */ }
  return 'opened';
}
