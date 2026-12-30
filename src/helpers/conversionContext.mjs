import { registrationReturnTo } from './authReturn.mjs';

// El destino validado puede ser una ficha o un plan que vuelve a esa ficha.
// Nunca enviamos la URL de acceso, parámetros de campaña ni rutas externas.
export function contextForConversion(context, returnTo) {
  if (!context?.journeyId || !context.sessionId) return {};
  const asset = registrationReturnTo(returnTo, true);
  const slug = asset ? decodeURIComponent(asset.split('/').pop()) : null;
  return { ...context, intentAssetId: null, intentAssetSlug: slug };
}
