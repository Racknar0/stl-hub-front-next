'use client';

import { getVisitIdentityFromMiddlewareCookie } from './attributionCookie';
import { guestStartAsset, nextJourney, rememberGuestView } from './commerceJourney';
import { contextForConversion } from './conversionContext.mjs';
import HttpService from '@/services/HttpService';
import useStore from '@/store/useStore';

const storageKey = 'stl_commerce_v1';
const queue = [];
let current;
let pendingSession;
let timer;
let attached = false;

function id() {
  return window.crypto?.randomUUID?.() || ('id_' + Date.now() + '_' + Math.random().toString(36).slice(2));
}

function writeCookie(name, value, seconds) {
  const domain = window.location.hostname.match(/(?:^|\.)(stlgratis\.com|stl-hub\.com)$/)?.[1];
  document.cookie = name + '=' + value + '; path=/; max-age=' + seconds + '; SameSite=Lax'
    + (domain ? '; domain=' + domain : '') + (location.protocol === 'https:' ? '; Secure' : '');
}

// La ficha puede montarse antes que ClientTracker. Preservar la primera visita sin UTM.
export function consumeNewCommerceSession(sessionId) {
  if (!sessionId || sessionId !== pendingSession) return false;
  pendingSession = null;
  return true;
}

export function getCommerceContext(eventName, assetId) {
  if (typeof window === 'undefined') return {};
  try {
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return {};
    let { anonId, sessionId } = getVisitIdentityFromMiddlewareCookie();
    const previousSession = sessionId;
    if (!/^[\w-]{8,64}$/.test(anonId || '')) {
      anonId = id();
      writeCookie('mkt_anon_id', anonId, 365 * 86400);
    }
    if (!/^[\w-]{8,64}$/.test(sessionId || '')) {
      sessionId = id();
      pendingSession = sessionId;
      writeCookie('mkt_session_id', sessionId, 7200);
    }
    if (previousSession !== sessionId && getVisitIdentityFromMiddlewareCookie().sessionId !== sessionId) return {};
    if (!current) {
      try { current = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
    }
    const campaign = new URLSearchParams(location.search).get('utm_campaign')?.slice(0, 120) || null;
    const updated = nextJourney(current, sessionId, campaign, id, eventName, Number(assetId));
    if (updated.journeyId !== current?.journeyId || updated.originAssetId !== current?.originAssetId ||
        updated.intentAssetId !== current?.intentAssetId) {
      current = updated;
      try { sessionStorage.setItem(storageKey, JSON.stringify(current)); } catch {}
    }
    const { journeyId, originAssetId, intentAssetId, reelId } = updated;
    return { anonId, sessionId, journeyId, originAssetId, intentAssetId, reelId };
  } catch { return {}; }
}

export function getConversionContext(returnTo) {
  return contextForConversion(getCommerceContext(), returnTo);
}

function flush() {
  clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  const events = queue.splice(0, 32);
  if (useStore.getState().roleId === 2) return;
  const { anonId, sessionId, journeyId, reelId } = events[0];
  const body = { anonId, sessionId, journeyId, reelId, events };
  const post = () => new HttpService().postData('/metrics/commerce', body, {
    adapter: 'fetch', fetchOptions: { keepalive: true }, timeout: 8000, silent: true,
  });
  post().catch(error => {
    // Reintento idempotente solo para errores transitorios.
    if (!error.response || error.response.status >= 500) {
      setTimeout(() => post().catch(() => {}), 2500);
    }
  });
}

export function trackCommerce(eventName, props = {}) {
  try {
    if (typeof window === 'undefined' || useStore.getState().roleId === 2 ||
        location.pathname.startsWith('/dashboard') || navigator.globalPrivacyControl === true ||
        navigator.doNotTrack === '1') return;
    const { surface, position, durationMs, reason, planId, currency, amount } = props;
    const ctx = getCommerceContext(eventName === 'login_required' && reason === 'free' ? null : eventName, props.assetId);
    if (!ctx.sessionId) return;
    if (eventName === 'guest_registration_view') {
      current = rememberGuestView(current, props);
      try { sessionStorage.setItem(storageKey, JSON.stringify(current)); } catch {}
    }
    const assetId = eventName === 'registration_started' ? guestStartAsset(current, props) : props.assetId;
    if (Object.hasOwn(props, 'returnTo')) {
      ctx.intentAssetId = Number.isSafeInteger(assetId) && assetId > 0 ? assetId : null;
    }
    if (!attached) {
      attached = true;
      window.addEventListener('pagehide', flush);
      document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    }
    if (queue.length && queue[0].sessionId !== ctx.sessionId) flush();
    queue.push({ eventId: id(), eventName, occurredAt: new Date().toISOString(), ...ctx,
      assetId, surface, position, durationMs, reason, planId, currency, amount });
    if (queue.length >= 32 || document.hidden ||
        ['premium_offer_click', 'plan_selected', 'checkout_started', 'guest_registration_view',
          'registration_started', 'registration_completed',
          'login_completed', 'login_required', 'download_opened'].includes(eventName)) flush();
    else if (!timer) timer = setTimeout(flush, 1200);
  } catch { /* La telemetría nunca interrumpe la navegación o el pago. */ }
}
