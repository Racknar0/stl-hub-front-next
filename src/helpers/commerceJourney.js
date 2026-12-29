// La sesión de marketing dura dos horas. Cada pestaña conserva su propio recorrido.
export function nextJourney(previous, sessionId, campaign, makeId, eventName, assetId) {
  const reelId = Number(/^reel[-_](\d+)$/i.exec(campaign || '')?.[1]) || null;
  const changedCampaign = campaign && previous?.campaign !== campaign;
  const journey = previous?.sessionId === sessionId && !changedCampaign
    ? { ...previous }
    : { sessionId, journeyId: makeId(), originAssetId: null, intentAssetId: null, reelId, campaign };
  if (Number.isSafeInteger(assetId) && assetId > 0) {
    if (['model_view', 'model_click', 'search_result_click', 'related_model_click'].includes(eventName)) {
      journey.originAssetId ||= assetId;
    }
    if (['premium_blocked', 'premium_offer_click', 'login_required'].includes(eventName)) {
      journey.originAssetId ||= assetId;
      journey.intentAssetId = assetId;
    }
  }
  return journey;
}
