import HttpService from './HttpService'

const http = new HttpService()

export async function sendSupportMessage(payload) {
  const { data } = await http.postData('/support-chat/reply', payload, { timeout: 25000 })
  return data
}

export async function listSupportConversations(before, signal, { includeShortcuts = false } = {}) {
  const { data } = await http.getRaw('/admin/support-chat/conversations', {
    params: { before, all: includeShortcuts ? '1' : undefined }, signal,
  })
  return data
}

export async function listSupportConversationTurns(sessionId, before, signal) {
  const { data } = await http.getRaw(`/admin/support-chat/conversations/${encodeURIComponent(sessionId)}`, {
    params: { before }, signal,
  })
  return data
}
