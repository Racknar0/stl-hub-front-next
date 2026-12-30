export function requiresVerification(error) {
  return error?.response?.status === 403 && error.response.data?.code === 'VERIFICATION_REQUIRED';
}

// El recordatorio es local a la pestaña y no guarda correo, enlace ni token.
const cooldownKey = userId => 'download.verify.after.' + userId;
export function remainingSeconds(userId, now = Date.now()) {
  try {
    const until = Number(sessionStorage.getItem(cooldownKey(userId)));
    return until > now && until <= now + 60000 ? Math.ceil((until - now) / 1000) : 0;
  } catch { return 0; }
}

export async function resendForDownload({ http, userId, currentUser, isEn }) {
  if (!userId || currentUser() !== userId) return { state: 'session' };
  const remaining = remainingSeconds(userId);
  if (remaining) return { state: 'wait', seconds: remaining };
  const options = { silent: true, timeout: 15000 };
  let sending = false;
  try {
    const { data } = await http.getRaw('/me/profile', options);
    if (currentUser() !== userId) return { state: 'session' };
    const email = data?.email;
    if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+$/.test(email)) return { state: 'failed' };
    sending = true;
    await http.postData('/auth/resend-activation', { email, language: isEn ? 'en' : 'es' }, options);
    if (currentUser() !== userId) return { state: 'session' };
    try { sessionStorage.setItem(cooldownKey(userId), String(Date.now() + 60000)); } catch { /* Solo en memoria. */ }
    return { state: 'sent', address: email[0] + '•••' + email.slice(email.indexOf('@')), seconds: 60 };
  } catch (error) {
    const status = error?.response?.status;
    if (status === 401 || currentUser() !== userId) return { state: 'session' };
    // Un 400 con correo válido puede indicar que ya se activó en otra pestaña.
    // La autorización sigue dependiendo de la descarga, nunca de esta respuesta.
    if (sending && status === 400) return { state: 'check' };
    if (status === 429) return { state: 'wait', seconds: 60 };
    return { state: 'failed' };
  }
}
