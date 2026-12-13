import HttpService from './HttpService'

export const defaultRoomSlug = 'talk-with-kraspa'
export const roomPath = (slug) => slug === defaultRoomSlug ? '/talk-with-kraspa' : `/live-translate/${encodeURIComponent(slug)}`
const http = new HttpService()
const adminPath = '/admin/live-translate'
const roomApi = '/live-translate'
const adminRoomPath = (slug) => `${adminPath}/rooms/${encodeURIComponent(slug)}`
const publicRoomApi = (slug) => `${roomApi}/${encodeURIComponent(slug)}`

function roomRequest(token, signal, timeout = 8000) {
  return { headers: { Authorization: token ? `Bearer ${token}` : false }, signal, timeout }
}

export async function listLiveTranslateRooms(signal) {
  const { data } = await http.getRaw(`${adminPath}/rooms`, { signal, timeout: 8000 })
  return data
}

export async function createLiveTranslateRoom(title, password) {
  const { data } = await http.postData(`${adminPath}/rooms`, { title, password }, { timeout: 8000 })
  return data
}

export async function saveLiveTranslatePassword(slug, password) {
  const { data } = await http.putData(adminRoomPath(slug), 'settings', { password }, { timeout: 8000 })
  return data
}

export async function setLiveTranslateRoomOpen(slug, open) {
  const { data } = await http.putData(adminRoomPath(slug), 'status', { open }, { timeout: 8000 })
  return data
}

export async function listLiveTranslateHistory(slug, before, signal) {
  const { data } = await http.getRaw(`${adminRoomPath(slug)}/history`, { signal, timeout: 8000, params: { before } })
  return data
}

export async function getLiveTranslateHistory(slug, session, signal) {
  const { data } = await http.getRaw(`${adminRoomPath(slug)}/history/${encodeURIComponent(session)}`, { signal, timeout: 15000 })
  return data
}

export async function getLiveTranslateStatus(slug, signal) {
  const { data } = await http.getRaw(`${publicRoomApi(slug)}/status`, roomRequest(null, signal))
  return data
}

export async function joinLiveTranslateRoom(slug, password, language) {
  const { data } = await http.postData(`${publicRoomApi(slug)}/join`, { password, language }, roomRequest())
  return data
}

export async function getLiveTranslateRoom(slug, token, after, signal) {
  const { data } = await http.getRaw(`${publicRoomApi(slug)}/room`, { ...roomRequest(token, signal), params: { after } })
  return data
}

export async function leaveLiveTranslateRoom(slug, token) {
  await http.deleteRaw(`${publicRoomApi(slug)}/room`, roomRequest(token))
}

export async function sendLiveTranslateAudio(slug, token, { audio, continuation, clipId }, signal) {
  await http.postData(`${publicRoomApi(slug)}/captions`, { audio, continuation, clipId }, roomRequest(token, signal, 33000))
}

export async function sendLiveTranslateMessage(slug, token, text, signal) {
  const { data } = await http.postData(`${publicRoomApi(slug)}/messages`, { text }, roomRequest(token, signal, 18000))
  return data
}
