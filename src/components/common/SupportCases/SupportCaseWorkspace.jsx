'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Alert, LinearProgress } from '@mui/material'
import useStore from '@/store/useStore'
import useResolvedLanguage from '@/hooks/useResolvedLanguage'
import { supportCasesCopy } from '@/i18n/supportCases'
import {
  createSupportCase, getSupportCase, listSupportCases, replyToSupportCase, updateSupportCaseStatus,
} from '@/services/SupportCaseService'
import styles from './SupportCaseWorkspace.module.scss'

const emptyList = { items: [], nextCursor: null }
const initialLimit = 2000
const replyLimit = 2000

export default function SupportCaseWorkspace({ admin = false, initialCategory, initialId, assetId, assetSlug }) {
  const language = useResolvedLanguage()
  const copy = supportCasesCopy[language]
  const prefix = language === 'en' ? '/en' : ''
  const token = useStore((state) => state.token)
  const hydrated = useStore((state) => state.hydrated)
  const [cases, setCases] = useState(emptyList)
  const [selectedId, setSelectedId] = useState(initialId)
  const [thread, setThread] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [nextStatus, setNextStatus] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [loadingThread, setLoadingThread] = useState(false)
  const [listError, setListError] = useState(false)
  const [threadError, setThreadError] = useState(false)
  const [mutationError, setMutationError] = useState('')
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(Boolean(initialCategory))
  const [category, setCategory] = useState(initialCategory || 'download')
  const [description, setDescription] = useState('')
  const [replyText, setReplyText] = useState('')
  const listRequest = useRef(null)
  const threadRequest = useRef(null)
  const lastWrite = useRef(null)
  const visibleThread = thread?.id === selectedId ? thread : null
  const boardTitle = admin ? copy.reports : copy.inbox
  const dateTime = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-CO', {
    dateStyle: 'medium', timeStyle: 'short',
  })

  const loadList = useCallback(async (before) => {
    listRequest.current?.abort()
    const request = new AbortController()
    listRequest.current = request
    setLoadingList(true)
    setListError(false)
    try {
      const page = await listSupportCases({ admin, before, status: statusFilter || undefined, signal: request.signal })
      if (!request.signal.aborted) setCases((current) => before ? { ...page, items: [...current.items, ...page.items] } : page)
    } catch {
      if (!request.signal.aborted) setListError(true)
    } finally {
      if (!request.signal.aborted) setLoadingList(false)
    }
  }, [admin, statusFilter])

  const loadThread = useCallback(async (id, before) => {
    threadRequest.current?.abort()
    const request = new AbortController()
    threadRequest.current = request
    setLoadingThread(true)
    setThreadError(false)
    try {
      const result = await getSupportCase(id, { admin, before, signal: request.signal })
      if (!request.signal.aborted) {
        setThread((current) => before ? { ...result, messages: [...result.messages, ...current.messages] } : result)
        setNextStatus(result.status)
      }
    } catch {
      if (!request.signal.aborted) setThreadError(true)
    } finally {
      if (!request.signal.aborted) setLoadingThread(false)
    }
  }, [admin])

  useEffect(() => {
    if (token) loadList()
    return () => listRequest.current?.abort()
  }, [token, loadList])

  useEffect(() => {
    if (token && selectedId) loadThread(selectedId)
    return () => threadRequest.current?.abort()
  }, [selectedId, token, loadThread])

  function selectCase(id) {
    setCreating(false)
    setReplyText('')
    setMutationError('')
    setSelectedId(id)
  }

  function requestKey(payload) {
    const key = JSON.stringify(payload)
    if (lastWrite.current?.key !== key) lastWrite.current = { key, id: crypto.randomUUID() }
    return lastWrite.current.id
  }

  async function submitReport(event) {
    event.preventDefault()
    if (busy || !description.trim()) return
    setBusy(true)
    setMutationError('')
    const message = description.trim()
    const model = initialCategory && (category === 'broken_link' || category === 'download') ? { assetId, assetSlug } : {}
    const fields = { category, message, ...model }
    try {
      const created = await createSupportCase({ ...fields, requestId: requestKey(fields) })
      lastWrite.current = null
      setDescription('')
      selectCase(created.id)
      setThread(created)
      loadList()
    } catch {
      setMutationError(copy.sendError)
    } finally {
      setBusy(false)
    }
  }

  async function submitReply(event) {
    event.preventDefault()
    if (busy || !visibleThread || !replyText.trim()) return
    setBusy(true)
    setMutationError('')
    const id = selectedId
    const message = replyText.trim()
    try {
      const updated = await replyToSupportCase(id, { message, requestId: requestKey({ id, message }) }, admin)
      lastWrite.current = null
      setReplyText('')
      setThread(updated)
      setNextStatus(updated.status)
      loadList()
    } catch (error) {
      setMutationError(error.response?.status === 409 ? copy.resolvedError : copy.sendError)
    } finally {
      setBusy(false)
    }
  }

  async function saveStatus() {
    if (busy || !visibleThread || !nextStatus || nextStatus === visibleThread.status) return
    setBusy(true)
    setMutationError('')
    try {
      setThread(await updateSupportCaseStatus(selectedId, nextStatus))
      loadList()
    } catch {
      setMutationError(copy.statusError)
    } finally {
      setBusy(false)
    }
  }

  if (!hydrated) return <div className={styles.workspace}><LinearProgress aria-label={copy.loading} /></div>
  if (!token) {
    const params = new URLSearchParams()
    if (initialId) params.set('case', initialId)
    if (initialCategory) params.set('category', initialCategory)
    if (assetId) params.set('assetId', assetId)
    if (assetSlug) params.set('assetSlug', assetSlug)
    const returnTo = `${prefix}/soporte${params.size ? `?${params}` : ''}`
    return (
      <section className={styles.workspace} aria-labelledby="support-inbox-title">
        <div className={styles.panel}>
          <h1 id="support-inbox-title">{copy.loginTitle}</h1>
          <Link className={styles.primary} href={`${prefix}/login?returnTo=${encodeURIComponent(returnTo)}`}>{copy.login}</Link>
        </div>
      </section>
    )
  }

  return (
    <section className={`${styles.workspace} ${admin ? styles.admin : ''}`} aria-labelledby="support-inbox-title">
      <header className={styles.toolbar}>
        <h1 id="support-inbox-title">{boardTitle}</h1>
        <div className={styles.actions}>
          {admin && (
            <select aria-label={copy.status} value={statusFilter} disabled={busy}
              onChange={(event) => { setCases(emptyList); setStatusFilter(event.target.value) }}>
              <option value="">{copy.allStates}</option>
              {Object.entries(copy.states).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          )}
          <button type="button" disabled={busy || loadingList || loadingThread} onClick={() => {
            loadList()
            if (selectedId) loadThread(selectedId)
          }}>{copy.refresh}</button>
          {!admin && <button type="button" className={styles.primary} disabled={busy} onClick={() => {
            setCreating((value) => !value)
            setMutationError('')
          }}>{creating ? copy.previousReports : copy.newCase}</button>}
        </div>
      </header>

      <div className={styles.columns}>
        <section className={styles.caseList} aria-label={boardTitle} aria-busy={loadingList}>
          {loadingList && <LinearProgress aria-label={copy.loading} />}
          {listError && <Alert severity="error">{copy.loadError}</Alert>}
          {!loadingList && !listError && !cases.items.length && <p className={styles.empty}>{copy.noCases}</p>}
          {cases.items.map((item) => (
            <button type="button" className={styles.caseRow} key={item.id} disabled={busy}
              aria-current={!creating && item.id === selectedId ? 'true' : undefined} onClick={() => selectCase(item.id)}>
              <strong>#{item.id} · {item.subject || copy.categories[item.category]}</strong>
              <span><span className={styles.status}>{copy.states[item.status]}</span> {dateTime.format(new Date(item.updatedAt))}</span>
            </button>
          ))}
          {cases.nextCursor && (
            <button type="button" className={styles.more} disabled={loadingList || busy} onClick={() => loadList(cases.nextCursor)}>{copy.more}</button>
          )}
        </section>

        <section className={styles.panel} aria-busy={loadingThread || busy}>
          {mutationError && <Alert severity="error">{mutationError}</Alert>}
          {creating ? (
            <form className={styles.form} onSubmit={submitReport}>
              <h2>{copy.newCase}</h2>
              <label>{copy.category}
                <select value={category} disabled={busy} onChange={(event) => setCategory(event.target.value)}>
                  {Object.entries(copy.categories).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                </select>
              </label>
              {assetSlug && <Link href={`${prefix}/asset/${encodeURIComponent(assetSlug)}`}>{copy.viewAsset}</Link>}
              <label>{copy.description}
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} disabled={busy}
                  maxLength={initialLimit} placeholder={copy.details} rows={5} required />
              </label>
              <button type="submit" className={styles.primary} disabled={busy || !description.trim()}>{busy ? copy.sending : copy.send}</button>
            </form>
          ) : (
            <>
              {loadingThread && <LinearProgress aria-label={copy.loading} />}
              {threadError && <Alert severity="error">{copy.openError}</Alert>}
              {!selectedId && <p className={styles.empty}>{copy.select}</p>}
              {visibleThread && (
                <>
                  <div className={styles.threadHeading}>
                    <div>
                      <h2>#{visibleThread.id} · {visibleThread.subject || copy.categories[visibleThread.category]}</h2>
                      <span className={styles.status}>{copy.states[visibleThread.status]}</span>
                    </div>
                    {visibleThread.asset?.slug && <Link href={`${prefix}/asset/${encodeURIComponent(visibleThread.asset.slug)}`}>{copy.viewAsset}</Link>}
                  </div>
                  {admin && (
                    <div className={styles.actions}>
                      <select aria-label={copy.status} value={nextStatus || visibleThread.status} disabled={busy} onChange={(event) => setNextStatus(event.target.value)}>
                        {Object.entries(copy.states).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                      </select>
                      <button type="button" disabled={busy || !nextStatus || nextStatus === visibleThread.status} onClick={saveStatus}>{copy.changeState}</button>
                    </div>
                  )}
                  <div className={styles.messages}>
                    {visibleThread.nextMessagesCursor && (
                      <button type="button" disabled={loadingThread || busy} onClick={() => loadThread(selectedId, visibleThread.nextMessagesCursor)}>{copy.older}</button>
                    )}
                    {visibleThread.messages.map((entry) => (
                      <article key={entry.id} className={`${styles.message} ${entry.author === 'ADMIN' ? styles.support : ''}`}>
                        <header><strong>{entry.author === 'ADMIN' ? copy.support : copy.visitor}</strong>
                          <time dateTime={entry.createdAt}>{dateTime.format(new Date(entry.createdAt))}</time>
                        </header>
                        <p>{entry.body}</p>
                      </article>
                    ))}
                  </div>
                  {visibleThread.status !== 'RESOLVED' && (
                    <form className={styles.form} onSubmit={submitReply}>
                      <label>{copy.yourReply}
                        <textarea rows={3} value={replyText} disabled={busy} maxLength={replyLimit}
                          onChange={(event) => setReplyText(event.target.value)} required />
                      </label>
                      <button type="submit" className={styles.primary} disabled={busy || !replyText.trim()}>{busy ? copy.sending : copy.reply}</button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </section>
  )
}
