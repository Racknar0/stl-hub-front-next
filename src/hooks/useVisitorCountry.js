'use client';

import { useEffect, useState } from 'react';
import HttpService from '@/services/HttpService';

const STORAGE_KEY = 'stl_visitor_country';
let pending = null;

// Respaldo si no llega el país de Cloudflare: la zona horaria America/Bogota es solo de Colombia
function countryFromTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/Bogota' ? 'CO' : null;
  } catch {
    return null;
  }
}

async function resolveCountry() {
  try {
    const cached = sessionStorage.getItem(STORAGE_KEY);
    if (cached) return cached;
  } catch { /* sin sessionStorage */ }
  let country = null;
  try {
    const res = await new HttpService().getData('/admin/settings/public/geo');
    country = res?.data?.country || null;
  } catch { /* se usa la zona horaria */ }
  country = country || countryFromTimezone() || 'XX';
  try { sessionStorage.setItem(STORAGE_KEY, country); } catch { /* sin sessionStorage */ }
  return country;
}

/**
 * País del visitante (código ISO de 2 letras, p. ej. 'CO'); null mientras se resuelve, 'XX' si no se sabe.
 * Se consulta una sola vez por sesión.
 */
export default function useVisitorCountry() {
  const [country, setCountry] = useState(null);
  useEffect(() => {
    let cancelled = false;
    pending = pending || resolveCountry();
    pending.then((c) => { if (!cancelled) setCountry(c); });
    return () => { cancelled = true; };
  }, []);
  return country;
}
