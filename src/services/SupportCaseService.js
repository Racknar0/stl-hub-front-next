import HttpService from './HttpService'

const http = new HttpService()
const userPath = '/me/support-cases'
const adminPath = '/admin/support-cases'

export async function listSupportCases({ admin, before, status, signal }) {
  const { data } = await http.getRaw(admin ? adminPath : userPath, {
    params: { before, status }, signal,
  })
  return data
}

export async function getSupportCase(id, { admin, before, signal } = {}) {
  const { data } = await http.getRaw(`${admin ? adminPath : userPath}/${id}`, {
    params: { before }, signal,
  })
  return data.case
}

export async function createSupportCase(fields) {
  const { data } = await http.postData(userPath, fields)
  return data.case
}

export async function replyToSupportCase(id, fields, admin) {
  const { data } = await http.postData(`${admin ? adminPath : userPath}/${id}/messages`, fields)
  return data.case
}

export async function updateSupportCaseStatus(id, status) {
  const { data } = await http.patchData(adminPath, id, { status })
  return data.case
}
