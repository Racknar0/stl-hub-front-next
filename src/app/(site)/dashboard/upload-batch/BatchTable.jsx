// ╔══════════════════════════════════════════════════════════════════════╗
// ║ BatchTable.jsx — ORQUESTADOR                                       ║
// ║ Estado central, hooks, callbacks y composición de sub-componentes  ║
// ╚══════════════════════════════════════════════════════════════════════╝
'use client'
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Box, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar, Alert, Typography, Button, IconButton, Tooltip } from '@mui/material'
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import HttpService from '@/services/HttpService'
import { useI18n } from '@/i18n'
import { confirmAlert, successAlert } from '@/helpers/alerts'

// ─── Componentes propios ───
import MetaCreateDialog from './MetaCreateDialog'
import ProfilesModal from './ProfilesModal'
import BatchControlPanel from './components/BatchControlPanel'
import BatchProgressBars from './components/BatchProgressBars'
import BatchPhotoRescan, { getPhotoRescanProgress } from './components/BatchPhotoRescan'
import BatchStorageBars from './components/BatchStorageBars'
import BatchSummaryBar from './components/BatchSummaryBar'
import BatchDataTable from './components/BatchDataTable'
import BatchFooter from './components/BatchFooter'
import ScpUploadDialog from './components/ScpUploadDialog'
import SimilaritySidebar from './components/SimilaritySidebar'
import CodexReview from './components/CodexReview'
import QrReviewDialog from './components/QrReviewDialog'
import QrReviewNavigation, { getQrReviewGroup } from './components/QrReviewNavigation'
import BrushPanel from './components/BrushPanel'
import { createBatchGate, isDoubt, isEditable, needsPhotos, planBatch, reviewSelection, saveReviewSelection } from './batchReadiness.mjs'
import { brushKey, rowHasBrush } from './brush'

const PHOTO_RESCAN_STORAGE_KEY = 'uploadBatch.photoRescan'
const BRUSH_STORAGE_KEY = 'uploadBatch.brush'
const readBrushStorage = (field) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BRUSH_STORAGE_KEY) || '{}')
    return Array.isArray(parsed?.[field]) ? parsed[field] : []
  } catch {
    return []
  }
}

// ─── Constantes ───
import {
  UI_ACCOUNT_LIMIT_MB, ACCOUNT_MAX_USAGE_PCT, MIN_SELECTOR_FREE_MB,
  REVIEW_ROW_HEIGHT, REVIEW_VIEWPORT_HEIGHT, RIGHT_SIDEBAR_WIDTH,
} from './constants'


// ─── Sørensen-Dice & Token Similarity Clustering Helpers ───
const getCharacterBigrams = (str) => {
  const bigrams = new Set()
  for (let i = 0; i < str.length - 1; i++) {
    bigrams.add(str.substring(i, i + 2))
  }
  return bigrams
}

const getSorensenDiceSimilarity = (setA, setB) => {
  if (setA.size === 0 || setB.size === 0) return 0
  let intersection = 0
  for (const item of setA) {
    if (setB.has(item)) {
      intersection++
    }
  }
  return (2 * intersection) / (setA.size + setB.size)
}

const getSemanticClustered = (items) => {
  if (items.length <= 1) return items

  const stopWords = new Set(['stl', 'pack', 'modelo', 'model', '3d', 'print', 'impresion', 'figure', 'figura', 'bust', 'busto', 'v1', 'v2', 'final', 'fixed', 'fix'])
  
  // 1. Precompute tokens, bigrams, and alphanumeric names for all items based on immutable folderName
  const itemData = items.map(item => {
    const rawName = String(item?.folderName || item?.nombre || '').toLowerCase()
    
    // Clean name: remove extensions and typical symbols
    const cleanName = rawName
      .replace(/\.(zip|rar|7z|7zs|tar|gz|tgz)(\d+)?$/i, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
    
    const tokens = cleanName.split(' ')
      .filter(w => w.length > 1 && !stopWords.has(w))
    
    return {
      item,
      nameAlnum: cleanName,
      tokens: new Set(tokens),
      bigrams: getCharacterBigrams(cleanName)
    }
  })

  // Pre-sort itemData alphabetically by cleaned alphanumeric name first for determinism
  itemData.sort((a, b) => a.nameAlnum.localeCompare(b.nameAlnum, undefined, { numeric: true, sensitivity: 'base' }))

  const sortedList = []
  const remaining = [...itemData]

  while (remaining.length > 0) {
    // Take the next alphabetically available item to start the cluster
    let current = remaining.shift()
    sortedList.push(current.item)

    let foundNext = true
    while (foundNext && remaining.length > 0) {
      let bestIndex = -1
      let bestScore = 0

      for (let i = 0; i < remaining.length; i++) {
        const candidate = remaining[i]
        
        // Sørensen-Dice bigram similarity
        const bigramScore = getSorensenDiceSimilarity(current.bigrams, candidate.bigrams)
        
        // Jaccard token overlap similarity
        let tokenIntersection = 0
        for (const token of current.tokens) {
          if (candidate.tokens.has(token)) {
            tokenIntersection++
          }
        }
        
        let tokenScore = 0
        if (tokenIntersection > 0) {
          const tokenUnion = current.tokens.size + candidate.tokens.size - tokenIntersection
          tokenScore = tokenUnion > 0 ? tokenIntersection / tokenUnion : 0
        }

        const combinedScore = Math.max(bigramScore, tokenScore)
        
        if (combinedScore > bestScore) {
          bestScore = combinedScore
          bestIndex = i
        }
      }

      // If the best match meets our similarity threshold (0.35)
      if (bestIndex !== -1 && bestScore >= 0.35) {
        current = remaining.splice(bestIndex, 1)[0]
        sortedList.push(current.item)
      } else {
        foundNext = false
      }
    }
  }

  return sortedList
}

function withoutExcludedImages(images, excludedPaths) {
  if (!Array.isArray(images) || !excludedPaths?.length) return images;
  const excluded = new Set(excludedPaths)
  return images.filter(path => !excluded.has(String(path).trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/^uploads\//i, '')))
}

export default function BatchTable() {
  const { get } = useI18n()
  const uploadText = get('batchUpload')
  const [pendingWrites, setPendingWrites] = useState(0)
  const gate = useMemo(() => createBatchGate(setPendingWrites), [])
  const [isDistributing, setIsDistributing] = useState(false)
  const distributionLock = useRef(false)
  const summaryRef = useRef(null)
  const qrText = get('batchQr')
  const [rows, setRows] = useState([])
  const [qrReviewRow, setQrReviewRow] = useState(null)
  const [isRequestingPhotoRescan, setIsRequestingPhotoRescan] = useState(false)
  const [isApprovingPendingBatch, setIsApprovingPendingBatch] = useState(false)
  const approvalLock = useRef(false)
  const [photoRescan, setPhotoRescan] = useState(null)
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PHOTO_RESCAN_STORAGE_KEY))
      if (Number.isFinite(saved?.runKey) && Array.isArray(saved.itemIds) && saved.itemIds.length) {
        setPhotoRescan({ runKey: saved.runKey, ids: new Set(saved.itemIds) })
      }
    } catch {}
  }, [])
  const [rejectedQrReview, setRejectedQrReview] = useState([])
  const [qrBlockedDialogOpen, setQrBlockedDialogOpen] = useState(false)
  const [qrBlockedReviewId, setQrBlockedReviewId] = useState(null)
  const [qrFocus, setQrFocus] = useState(null)
  const handledQrFocusRef = useRef(null)
  const qrUpdateSequenceRef = useRef(0)
  const qrRowUpdatesRef = useRef(new Map())
  const applyQrReviewChanges = useCallback((changes) => {
    if (!changes.length) return
    const updated = new Map(changes.map(({ itemId, review }) => [Number(itemId), review]))
    const sequence = ++qrUpdateSequenceRef.current
    updated.forEach((_, id) => qrRowUpdatesRef.current.set(id, sequence))
    setRows((current) => current.map((row) => {
      const review = updated.get(row.id)
      if (!review) return row
      const { status, pending, corrected, pendingHandles } = review
      const excludedPaths = review.excludedPaths ?? review.exclusions?.map((image) => image.path) ?? []
      return {
        ...row,
        imagenes: withoutExcludedImages(row.imagenes, excludedPaths),
        qrReview: { status, pending, corrected, pendingHandles, excludedPaths, codexPhoto: review.codexPhoto, cover: review.cover },
      }
    }))
    setRejectedQrReview((current) => current.flatMap((item) => {
      const review = updated.get(Number(item.itemId))
      if (!review) return [item]
      if (review.status === 'ready' && !review.pending) return []
      return [{ ...item, status: review.status, pending: review.pending }]
    }))
  }, [])

  const handleQrReviewChange = useCallback((itemId, review) => {
    applyQrReviewChanges([{ itemId, review }])
  }, [applyQrReviewChanges])
  const [toast, setToast] = useState({ open: false, msg: '', type: 'info' })

  useEffect(() => {
    if (qrBlockedReviewId == null || qrReviewRow?.id !== qrBlockedReviewId) return
    if (rejectedQrReview.some((item) => Number(item.itemId) === qrBlockedReviewId)) return

    const next = rejectedQrReview
      .map((item) => rows.find((row) => row.id === Number(item.itemId)))
      .find(Boolean)
    setQrBlockedReviewId(next?.id ?? null)
    setQrReviewRow(next ?? null)
    if (!next && rejectedQrReview.length > 0) setQrBlockedDialogOpen(true)
    if (!next && rejectedQrReview.length === 0) {
      setToast({ open: true, msg: uploadText.continuePhotos, type: 'success' })
    }
  }, [qrBlockedReviewId, qrReviewRow?.id, rejectedQrReview, rows, uploadText])
  const [cuentas, setCuentas] = useState([]) // Fetch MEGA accounts logic needed
  const [isScanning, setIsScanning] = useState(false)
  const [scanStatus, setScanStatus] = useState(null)
  const [isApplyingAiMetadata, setIsApplyingAiMetadata] = useState(false)
  const [isRetryingAi, setIsRetryingAi] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isStoppingAll, setIsStoppingAll] = useState(false)
  const [categoriesCatalog, setCategoriesCatalog] = useState([])
  const [tagsCatalog, setTagsCatalog] = useState([])
  const [aiRetryCandidateIds, setAiRetryCandidateIds] = useState([])

  const [scpModalOpen, setScpModalOpen] = useState(false)
  const [scpCommandData, setScpCommandData] = useState(null)
  const [scpCommandError, setScpCommandError] = useState('')
  const [scpCommandLoading, setScpCommandLoading] = useState(false)
  const [scpDropActive, setScpDropActive] = useState(false)
  const [scpIndexedFile, setScpIndexedFile] = useState(null)
  const [scpUploadProbe, setScpUploadProbe] = useState({
    exists: false,
    percent: 0,
    sizeB: 0,
    speedMBs: 0,
    done: false,
    error: '',
  })
  const scpPickerRef = React.useRef(null)
  const scpProbeRef = React.useRef({ sizeB: 0, ts: 0 })
  const accountsRequest = useRef(null)
  const distributionAccountIdsRef = React.useRef([])
  const distributionSelectionDirtyRef = React.useRef(false)
  const scanTerminalToastRef = React.useRef('')
  const scanTrackingSinceRef = React.useRef(0)

  const [profilesModalOpen, setProfilesModalOpen] = useState(false)
  const [selectedRowIdPerfil, setSelectedRowIdPerfil] = useState(null)

  const [previewImage, setPreviewImage] = useState(null)
  const [watchBatchRun, setWatchBatchRun] = useState({ active: false, trackedIds: [], sawInFlight: false })
  const [distributionAccountIds, setDistributionAccountIds] = useState([])
  const [reviewMode, setReviewMode] = useState(false)
  const [codexOpen, setCodexOpen] = useState(false)
  const [onlyDoubts, setOnlyDoubts] = useState(false)
  const [onlyPhotos, setOnlyPhotos] = useState(false)
  const decisionPending = useRef(new Set())
  const groupLock = useRef(false)
  const [savingGroup, setSavingGroup] = useState(null)
  const nextDoubt = useRef(null)
  const [undoDecision, setUndoDecision] = useState(null)
  const [codexTrash, setCodexTrash] = useState([])
  const [codexHistory, setCodexHistory] = useState([])
  const codexRevision = useRef(0)
  const [useTelegramSource, setUseTelegramSource] = useState(false)
  const [semanticSort, setSemanticSort] = useState(true)
  const [summaryFilter, setSummaryFilter] = useState('all')
  const [sizeFilterGb, setSizeFilterGb] = useState('')
  const [reviewScrollTop, setReviewScrollTop] = useState(0)
  const reviewScrollRef = React.useRef(null)

  // SIMILARS SIDEBAR STATES
  const [searchSidebarOpen, setSearchSidebarOpen] = useState(false)
  const [searchSidebarSide, setSearchSidebarSide] = useState('right')
  const [similaritySelectedId, setSimilaritySelectedId] = useState(null)
  const [similarityMap, setSimilarityMap] = useState({})
  const similarityMapRef = React.useRef({})
  React.useEffect(() => {
    similarityMapRef.current = similarityMap
  }, [similarityMap])
  const similarityLruRef = React.useRef([])
  const [precalcStatus, setPrecalcStatus] = useState({
    running: false,
    total: 0,
    processed: 0,
    currentItemId: null,
    currentTitle: '',
    errors: 0,
  })
  const [aiMetadataStatus, setAiMetadataStatus] = useState({
    running: false,
    total: 0,
    processed: 0,
    currentItemTitle: '',
    message: '',
  })
  const stableSemanticOrderRef = useRef(new Map())
  const http = useMemo(() => new HttpService(), [])

  // ── Always-fresh ref to rows for use in async/callback functions ──
  const rowsRef = useRef(rows)
  React.useLayoutEffect(() => { rowsRef.current = rows }, [rows])

  // ── Always-fresh refs for similarity selection and visible entries to prevent race conditions ──
  const similaritySelectedIdRef = useRef(similaritySelectedId)
  React.useEffect(() => { similaritySelectedIdRef.current = similaritySelectedId }, [similaritySelectedId])

  const visibleEntriesRef = useRef([])
  // We will update visibleEntriesRef in useEffect after it is defined, or sync it whenever visibleEntries changes.

  // ── Optimistic delete tracking: prevents fetchQueue polling from reinserting deleted rows ──
  const optimisticDeletedIdsRef = useRef(new Set())

  // ── Confirmed delete tracking: prevents replica lag/cache from reinserting successfully deleted rows ──
  const confirmedDeletedIdsRef = useRef(new Set())

  // ── DELETE FROM SIDEBAR: queue + alerts ──
  const [deletingAssetIds, setDeletingAssetIds] = useState(new Set())
  const [deleteAlerts, setDeleteAlerts] = useState([])
  const deleteQueueRef = useRef([])
  const deleteProcessingRef = useRef(false)

  const uploadsBase = useMemo(() => {
    return process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000'
  }, [])
  
  const sidebarQueueItem = rows.find(r => r.id === similaritySelectedId)
  const sidebarSimilarity = similarityMap[similaritySelectedId]
  const toggleSearchSidebarSide = () => setSearchSidebarSide(p => p==='right' ? 'left' : 'right')

  // ── DELETE FROM SIDEBAR: handler + queue processor ──
  const processDeleteQueue = useCallback(async () => {
    if (deleteProcessingRef.current) return
    deleteProcessingRef.current = true

    while (deleteQueueRef.current.length > 0) {
      const { assetId, label } = deleteQueueRef.current[0]
      const alertId = `del-${assetId}-${Date.now()}`

      // Show "Eliminando..." alert
      setDeleteAlerts(prev => [
        ...prev,
        { id: alertId, assetId, label, status: 'deleting' }
      ])

      // Keep a backup of the similarity map to restore on failure
      const backupSimilarityMap = similarityMapRef.current

      let result = { dbDeleted: false, megaDeleted: false, error: false }
      try {
        const res = await http.deleteData('/assets', assetId)
        result.dbDeleted = !!res?.data?.dbDeleted
        result.megaDeleted = !!res?.data?.megaDeleted
      } catch (e) {
        console.error('[DELETE_SIDEBAR] Error deleting asset', assetId, e)
        result.error = true
      }

      // Remove from deleting set
      setDeletingAssetIds(prev => {
        const next = new Set(prev)
        next.delete(assetId)
        return next
      })

      // If deletion failed, restore the asset to the UI
      if (result.error || !result.dbDeleted) {
        setSimilarityMap(backupSimilarityMap)
      }

      // Update alert to final status
      const finalStatus = result.error
        ? 'error'
        : (result.dbDeleted && result.megaDeleted)
          ? 'success'
          : 'partial'

      setDeleteAlerts(prev =>
        prev.map(a => a.id === alertId ? { ...a, status: finalStatus } : a)
      )

      // Auto-dismiss final alerts after 4s
      setTimeout(() => {
        setDeleteAlerts(prev => prev.filter(a => a.id !== alertId))
      }, 4000)

      // Remove processed item from queue
      deleteQueueRef.current.shift()
    }

    deleteProcessingRef.current = false
  }, [http])

  const handleDeleteFromSimilar = useCallback((assetId, label) => {
    // Add to deleting set (disables button)
    setDeletingAssetIds(prev => new Set(prev).add(assetId))

    // Optimistic Update: immediately filter out the deleted asset from all lists in similarityMap (0ms)
    setSimilarityMap(prev => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (next[key]?.items) {
          next[key] = {
            ...next[key],
            items: next[key].items.filter(item => item.id !== assetId)
          }
        }
      }
      similarityMapRef.current = next // Synchronously update ref
      return next
    })

    // Enqueue
    deleteQueueRef.current.push({ assetId, label })

    // Update queue count in active alert
    setDeleteAlerts(prev => {
      const active = prev.find(a => a.status === 'deleting')
      if (active) {
        return prev.map(a =>
          a.status === 'deleting'
            ? { ...a, queueCount: deleteQueueRef.current.length }
            : a
        )
      }
      return prev
    })

    // Kick processor
    void processDeleteQueue()
  }, [processDeleteQueue])

  const handleDeleteImageFromSimilar = useCallback(async (assetId, imageSrc) => {
    const currentMap = similarityMapRef.current
    let nextMap = { ...currentMap }
    
    let targetAsset = null
    for (const key of Object.keys(nextMap)) {
      const items = nextMap[key]?.items || []
      const found = items.find(item => Number(item.id) === Number(assetId))
      if (found) {
        targetAsset = found
        break
      }
    }
    
    if (!targetAsset) return
    
    const currentImages = Array.isArray(targetAsset.images) ? targetAsset.images : []
    const nextImages = currentImages.filter(img => img !== imageSrc)
    
    setSimilarityMap(prev => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (next[key]?.items) {
          next[key] = {
            ...next[key],
            items: next[key].items.map(item => {
              if (Number(item.id) === Number(assetId)) {
                return {
                  ...item,
                  images: nextImages
                }
              }
              return item
            })
          }
        }
      }
      similarityMapRef.current = next
      return next
    })
    
    try {
      await http.putData('/assets', assetId, { images: nextImages })
      setToast({ open: true, msg: 'Imagen eliminada del asset con éxito', type: 'success' })
    } catch (e) {
      console.error('[SIDEBAR_DELETE_IMG] Failed to delete image from asset', e)
      setToast({ open: true, msg: 'Fallo al eliminar imagen del asset', type: 'error' })
      setSimilarityMap(currentMap)
      similarityMapRef.current = currentMap
    }
  }, [http, setToast])

  const compactActionBtnSx = {
    borderRadius: 2,
    textTransform: 'none',
    fontWeight: 700,
    fontSize: 13,
    px: 1.4,
    py: 0.55,
    minHeight: 34,
    whiteSpace: 'nowrap',
  }

  const batchPlan = useMemo(() => planBatch(rows), [rows])

  const matchesSummaryFilter = useCallback((row, filter) => {
    const currentFilter = String(filter || 'all').toLowerCase()
    const st = String(row?.estado || '').toLowerCase()
    const retryable = st === 'borrador' || st === 'error'

    if (currentFilter === 'all') return true
    if (currentFilter === 'ready') return retryable && batchPlan.readyIds.has(row.id)
    if (currentFilter === 'pending') return retryable && !batchPlan.readyIds.has(row.id)
    if (currentFilter === 'processing') return st === 'procesando'
    if (currentFilter === 'active') {
      const main = String(row?.mainStatus || '').toUpperCase()
      const backup = String(row?.backupStatus || '').toUpperCase()
      return main === 'EXTRACTING' || main === 'COMPRESSING' || main === 'UPLOADING' || backup === 'UPLOADING'
    }
    if (currentFilter === 'completed') return st === 'completado'
    if (currentFilter === 'error') return st === 'error'
    if (currentFilter === 'heavy') {
      const minSizeMb = (Number(sizeFilterGb) || 0) * 1024
      return Number(row?.pesoMB || 0) >= minSizeMb
    }
    return true
  }, [batchPlan, sizeFilterGb])

  const handleSummaryFilterChange = useCallback((nextFilter) => {
    setOnlyDoubts(false)
    setOnlyPhotos(false)
    const normalized = String(nextFilter || 'all').toLowerCase()
    setSummaryFilter((prev) => (prev === normalized ? 'all' : normalized))
  }, [])

  const reviewRows = useMemo(() => {
    return rows.filter((r) => {
      if (onlyDoubts) return isDoubt(r)
      if (onlyPhotos) return isEditable(r) && needsPhotos(r)
      const st = String(r?.estado || '').toLowerCase()
      return st === 'borrador' || st === 'error'
    })
  }, [rows, onlyDoubts, onlyPhotos])

  useEffect(() => {
    if (!reviewRows.length) {
      if (onlyDoubts) setOnlyDoubts(false)
      if (onlyPhotos) setOnlyPhotos(false)
    }
  }, [onlyDoubts, onlyPhotos, reviewRows.length])

  const pendingBatchIds = useMemo(() => reviewRows
    .filter((row) => row.qrReview?.status === 'review' && row.qrReview.pending > 0)
    .map((row) => row.id), [reviewRows])

  const pendingQrHandles = useMemo(() => {
    const handles = new Map()
    for (const row of reviewRows) {
      if (row.qrReview?.status !== 'review') continue
      for (const [handle, count] of Object.entries(row.qrReview.pendingHandles || {})) {
        const match = handles.get(handle) || { count: 0, itemIds: [] }
        match.count += count
        match.itemIds.push(row.id)
        handles.set(handle, match)
      }
    }
    return handles
  }, [reviewRows])

  const approveRepeatedQrHandle = async (handle) => {
    const match = pendingQrHandles.get(handle)
    if (!match) throw new Error(qrText.quickActionError)
    const { data } = await http.postData('/batch-imports/photos/approve-handle', { handle, itemIds: match.itemIds })
    if (!data?.success) throw new Error(data?.message || qrText.quickActionError)
    applyQrReviewChanges(data.approved)
    const summary = qrText.quickHandleApproved.replace('{count}', data.count).replace('{handle}', handle)
    const skipped = data.skipped.length ? qrText.quickHandleSkipped.replace('{count}', data.skipped.length) : ''
    setToast({ open: true, msg: [summary, skipped].filter(Boolean).join(' '), type: skipped ? 'warning' : 'success' })
  }

  const visibleRows = useMemo(() => {
    const base = reviewMode ? reviewRows : rows
    const filtered = onlyDoubts || onlyPhotos ? reviewRows : base.filter((r) => matchesSummaryFilter(r, summaryFilter))

    // 1. Group items by priority status
    const priorityGroups = [[], [], [], []]
    
    filtered.forEach(r => {
      const st = String(r?.estado || '').toLowerCase()
      const main = String(r?.mainStatus || '').toUpperCase()
      const backup = String(r?.backupStatus || '').toUpperCase()
      
      if (st === 'procesando' || main === 'UPLOADING' || backup === 'UPLOADING') {
        priorityGroups[0].push(r)
      } else if (st === 'error') {
        priorityGroups[1].push(r)
      } else if (st === 'borrador') {
        priorityGroups[2].push(r)
      } else {
        priorityGroups[3].push(r)
      }
    })

    // 2. Sort each priority group
    const sortedGroups = priorityGroups.map(group => {
      if (semanticSort) {
        // Check if all items in this group already have a cached semantic order index
        const hasAllCached = group.every(item => stableSemanticOrderRef.current.has(item.id))
        
        let clustered
        if (hasAllCached) {
          // Sort based on the cached semantic order index
          clustered = [...group].sort((a, b) => {
            const indexA = stableSemanticOrderRef.current.get(a.id)
            const indexB = stableSemanticOrderRef.current.get(b.id)
            return indexA - indexB
          })
        } else {
          // Run the clustering algorithm
          clustered = getSemanticClustered(group)
          // Update the cache with the new clustered order
          clustered.forEach((item, index) => {
            stableSemanticOrderRef.current.set(item.id, index)
          })
        }
        return clustered
      } else {
        // Classic alphabetical sort based on folderName falling back to nombre
        return [...group].sort((a, b) => {
          const nameA = String(a?.folderName || a?.nombre || '').toLowerCase()
          const nameB = String(b?.folderName || b?.nombre || '').toLowerCase()
          return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' })
        })
      }
    })

    // 3. Flatten sorted groups into a single array
    return sortedGroups.flat()
  }, [reviewMode, reviewRows, rows, matchesSummaryFilter, summaryFilter, semanticSort, onlyDoubts, onlyPhotos])

  const rowIndexById = useMemo(() => {
    const m = new Map()
    rows.forEach((r, i) => m.set(Number(r?.id || 0), i))
    return m
  }, [rows])

  const visibleEntries = useMemo(() => {
    return visibleRows
      .map((row, visibleIndex) => ({ row, visibleIndex, rowIndex: Number(rowIndexById.get(Number(row?.id || 0))) }))
      .filter((entry) => Number.isFinite(entry.rowIndex) && entry.rowIndex >= 0)
  }, [visibleRows, rowIndexById])

  React.useEffect(() => {
    visibleEntriesRef.current = visibleEntries
  }, [visibleEntries])

  const virtualizer = useVirtualizer({
    count: visibleEntries.length,
    getScrollElement: () => reviewScrollRef.current,
    estimateSize: () => reviewMode ? REVIEW_ROW_HEIGHT : 110,
    getItemKey: (index) => visibleEntries[index]?.row?.id ?? index,
    overscan: 7,
  })

  const virtualItems = virtualizer.getVirtualItems()

  const qrGroups = useMemo(() => {
    const groups = { ok: [], review: [], confirmed: [] }
    if (!reviewMode) return groups
    for (const row of reviewRows) {
      const group = getQrReviewGroup(row.qrReview)
      if (group && group !== 'analyzing') groups[group].push(row.id)
    }
    return groups
  }, [reviewMode, reviewRows])

  const jumpToQrGroup = useCallback((group) => {
    const ids = qrGroups[group]
    if (!ids.length) return

    const matches = new Set(ids)
    const visibleMatches = visibleEntries.filter(({ row }) => matches.has(row.id))
    const anchor = qrFocus?.group === group
      ? visibleEntries.findIndex(({ row }) => row.id === qrFocus.id)
      : -1
    const next = visibleMatches.find(({ visibleIndex }) => visibleIndex > anchor)
    if (visibleMatches.length < ids.length) setSummaryFilter('all')
    setQrFocus({ group, id: next?.row.id ?? visibleMatches[0]?.row.id ?? ids[0] })
  }, [qrGroups, qrFocus, visibleEntries])

  const qrFocusIndex = qrFocus
    ? visibleEntries.findIndex(({ row }) => row.id === qrFocus.id)
    : -1
  const qrFocusRendered = virtualItems.some(({ index }) => index === qrFocusIndex)

  useEffect(() => {
    if (!reviewMode || qrFocusIndex < 0 || handledQrFocusRef.current === qrFocus) return
    virtualizer.scrollToIndex(qrFocusIndex, { align: 'center', behavior: 'auto' })
  }, [reviewMode, qrFocus, qrFocusIndex, virtualizer])

  const qrScrollInProgress = virtualizer.isScrolling
  useEffect(() => {
    if (!reviewMode || !qrFocusRendered || qrScrollInProgress ||
        handledQrFocusRef.current === qrFocus) return undefined
    // Esperar a que la fila deje de moverse mientras el virtualizador corrige su altura.
    const frame = requestAnimationFrame(() => {
      if (virtualizer.isScrolling) return
      const button = reviewScrollRef.current?.querySelector('button[data-qr-item-id="' + qrFocus.id + '"]')
      if (!button) return
      button.focus({ preventScroll: true })
      handledQrFocusRef.current = qrFocus
    })
    return () => cancelAnimationFrame(frame)
  }, [reviewMode, qrFocus, qrFocusRendered, qrScrollInProgress, virtualizer])

  const visibleColumnCount = reviewMode ? 2 : 6

  const makeUploadsUrl = useCallback((relativeOrUrl) => {
    const value = String(relativeOrUrl || '').trim()
    if (!value) return ''
    if (/^https?:\/\//i.test(value)) return value
    const rel = value.replace(/^\/+/, '')
    const encodedRel = rel.split('/').map(segment => encodeURIComponent(segment)).join('/')
    return `${uploadsBase}/uploads/${encodedRel}`
  }, [uploadsBase])

  const startSimilarityCheck = useCallback(async (row) => {
    const id = Number(row?.id || 0)
    if (!id) return

    // 0. Si ya tiene similarResults pre-calculados en BD, cargar al instante a 0ms sin llamadas de red
    if (row?.similarResults !== undefined && row?.similarResults !== null) {
      setSimilarityMap((m) => {
        if (m?.[id]?.status === 'done') return m
        return {
          ...(m || {}),
          [id]: {
            status: 'done',
            items: Array.isArray(row.similarResults) ? row.similarResults : [],
            error: '',
            phase: 'Completado',
            query: String(row?.nombre || ''),
            imageHashCount: 0,
          },
        }
      })
      return
    }

    // Cache check: Avoid refetching if already done or loading
    const cached = similarityMapRef.current?.[id]
    if (cached?.status === 'done' || cached?.status === 'loading') {
      return
    }

    const titleValue = String(row?.nombre || '').trim()
    const archiveName = `${titleValue || `batch-${id}`}.rar`

    setSimilarityMap((m) => {
      const next = {
        ...(m || {}),
        [id]: {
          ...(m?.[id] || {}),
          status: 'loading',
          phase: 'Buscando similares…',
          items: [],
          error: '',
          imageHashCount: 0,
        },
      }

      // LRU Eviction: track visited IDs in a ref, keeping max 500 entries
      let lru = similarityLruRef.current.filter((x) => x !== id)
      lru.push(id)
      while (lru.length > 500) {
        const evictedId = lru.shift()
        if (evictedId !== id && evictedId !== similaritySelectedIdRef.current) {
          delete next[evictedId]
        }
      }
      similarityLruRef.current = lru

      return next
    })

    try {
      const imagePath = Array.isArray(row?.imagenes) && row.imagenes.length > 0 ? row.imagenes[0] : null

      const payload = {
        imagePath: imagePath,
        textContext: titleValue,
        limit: 6,
        batchItemId: id,
      }

      const r = await http.postData('/ai/search-by-local-image', payload)
      const data = r?.data || {}
      const items = Array.isArray(data?.items) ? data.items : []

      // Actualizar fila localmente para que subsiguientes selecciones tengan 0ms
      setRows((prev) => prev.map((item) => (item.id === id ? { ...item, similarResults: items } : item)))

      setSimilarityMap((m) => {
        const next = {
          ...(m || {}),
          [id]: {
            status: 'done',
            items,
            error: '',
            phase: 'Completado',
            query: String(data?.query || archiveName),
            imageHashCount: 0,
          },
        }
        return next
      })
    } catch (e) {
      console.error('batch similarity check error', e)
      setSimilarityMap((m) => {
        const next = {
          ...(m || {}),
          [id]: {
            status: 'error',
            items: [],
            error: 'No se pudo buscar similares',
            phase: 'Error',
            imageHashCount: 0,
          },
        }
        return next
      })
    }
  }, [http, makeUploadsUrl])

  const handleOpenSimilar = useCallback((row) => {
    if (!row?.id) return
    const id = Number(row.id)
    setSimilaritySelectedId(id)
    similarityLruRef.current = [
      ...similarityLruRef.current.filter((x) => x !== id),
      id
    ]
    void startSimilarityCheck(row)
  }, [startSimilarityCheck])

  const scrollReviewToVisible = useCallback((index) => {
    if (!reviewMode) return
    const el = reviewScrollRef.current
    if (!el) return

    const safeIndex = Math.max(0, Number(index || 0))
    const rowSelector = `tr[data-index="${safeIndex}"]`

    const ensureVisible = () => {
      const rowEl = el.querySelector(rowSelector)
      if (rowEl?.scrollIntoView) {
        rowEl.scrollIntoView({ block: 'center', inline: 'nearest' })
        return
      }

      const rowTop = Math.max(0, safeIndex * REVIEW_ROW_HEIGHT)
      const clientHeight = Number(el.clientHeight || REVIEW_VIEWPORT_HEIGHT)
      const targetScroll = Math.max(0, rowTop - (clientHeight / 2) + (REVIEW_ROW_HEIGHT / 2))
      el.scrollTop = targetScroll
    }

    ensureVisible()
    requestAnimationFrame(ensureVisible)
  }, [reviewMode])

  const openSimilarAtVisibleIndex = useCallback((index) => {
    const total = visibleEntries.length
    if (!total) return
    const safeIndex = Math.max(0, Math.min(total - 1, Number(index || 0)))
    const target = visibleEntries[safeIndex]?.row
    if (!target) return
    setSimilaritySelectedId(target.id)
    void startSimilarityCheck(target)
    scrollReviewToVisible(safeIndex)
  }, [visibleEntries, startSimilarityCheck, scrollReviewToVisible])

  // ── Centralized Prefetching: calienta el cache local para los siguientes 2 elementos si ya están pre-calculados ──
  useEffect(() => {
    if (!reviewMode) return
    if (!similaritySelectedId) return

    const total = visibleEntries.length
    if (!total) return

    const safeIndex = visibleEntries.findIndex((entry) => Number(entry?.row?.id || 0) === Number(similaritySelectedId))
    if (safeIndex < 0) return

    // Debounce to prevent flooding during rapid navigation
    const timer = setTimeout(() => {
      for (let i = 1; i <= 2; i++) {
        const nextIdx = safeIndex + i
        if (nextIdx < total) {
          const nextTarget = visibleEntries[nextIdx]?.row
          // Calentar cache al instante (0ms) si ya tiene similarResults
          if (nextTarget && nextTarget.similarResults !== undefined && nextTarget.similarResults !== null) {
            void startSimilarityCheck(nextTarget)
          }
        }
      }
    }, 200)

    return () => clearTimeout(timer)
  }, [reviewMode, similaritySelectedId, visibleEntries, startSimilarityCheck])

  const moveReviewFocus = useCallback((delta) => {
    if (!reviewMode) return
    const ids = visibleEntries.map((entry) => Number(entry?.row?.id || 0)).filter((n) => Number.isFinite(n) && n > 0)
    if (!ids.length) return

    const currentIdx = ids.findIndex((id) => id === Number(similaritySelectedId || 0))
    let nextIdx = 0
    if (currentIdx >= 0) {
      nextIdx = Math.max(0, Math.min(ids.length - 1, currentIdx + Number(delta || 0)))
      if (nextIdx === currentIdx) return
    } else {
      nextIdx = Number(delta || 0) < 0 ? ids.length - 1 : 0
    }

    openSimilarAtVisibleIndex(nextIdx)
  }, [reviewMode, visibleEntries, similaritySelectedId, openSimilarAtVisibleIndex])

  useEffect(() => {
    if (!reviewMode) return
    if (!similaritySelectedId) return
    if (optimisticDeletedIdsRef.current.has(Number(similaritySelectedId))) return

    const exists = visibleEntries.some((entry) => Number(entry?.row?.id || 0) === Number(similaritySelectedId || 0))
    if (!exists) setSimilaritySelectedId(null)
  }, [reviewMode, similaritySelectedId, visibleEntries])

  useEffect(() => {
    if (nextDoubt.current == null) return
    const target = nextDoubt.current
    nextDoubt.current = null
    if (!visibleEntries.length) {
      setSimilaritySelectedId(null)
      return
    }
    const index = Math.max(0, visibleEntries.findIndex(e => e.row.id === target))
    if (reviewMode) openSimilarAtVisibleIndex(index)
    virtualizer.scrollToIndex(index, { align: 'start' })
  }, [visibleEntries, reviewMode, openSimilarAtVisibleIndex, virtualizer])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (searchSidebarSide === 'left' && searchSidebarOpen) {
      document.documentElement.style.setProperty('--dash-sidebar-width', `${RIGHT_SIDEBAR_WIDTH}px`)
    } else {
      document.documentElement.style.setProperty('--dash-sidebar-width', '240px')
    }
    // Cleanup al desmontar
    return () => {
      try { document.documentElement.style.setProperty('--dash-sidebar-width', '240px') } catch {}
    }
  }, [searchSidebarSide, searchSidebarOpen])

  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createModalType, setCreateModalType] = useState('')
  const [createModalRowId, setCreateModalRowId] = useState(null)

  useEffect(() => {
    distributionAccountIdsRef.current = Array.isArray(distributionAccountIds) ? distributionAccountIds : []
  }, [distributionAccountIds])

  const formatBytes = useCallback((b) => {
    const n = Number(b || 0)
    if (!Number.isFinite(n) || n <= 0) return '0 B'
    if (n < 1024) return `${n} B`
    const kb = n / 1024
    if (kb < 1024) return `${kb.toFixed(1)} KB`
    const mb = kb / 1024
    if (mb < 1024) return `${mb.toFixed(1)} MB`
    const gb = mb / 1024
    return `${gb.toFixed(2)} GB`
  }, [])

  const pickScpFile = useCallback((filesLike) => {
    const files = Array.from(filesLike || [])
    if (!files.length) return

    const selected = files.reduce((best, curr) => {
      if (!best) return curr
      return Number(curr?.size || 0) > Number(best?.size || 0) ? curr : best
    }, null)

    if (!selected) return

    const fileMeta = {
      name: String(selected.name || '').trim(),
      size: Math.max(0, Number(selected.size || 0)),
      relPath: String(selected.webkitRelativePath || '').trim(),
    }

    if (!fileMeta.name) {
      setToast({ open: true, msg: 'Archivo inválido para SCP.', type: 'warning' })
      return
    }

    setScpIndexedFile(fileMeta)
    setScpUploadProbe({ exists: false, percent: 0, sizeB: 0, speedMBs: 0, done: false, error: '' })
    scpProbeRef.current = { sizeB: 0, ts: 0 }
    setScpModalOpen(true)
    setScpCommandData(null)
    setScpCommandError('')
  }, [])

  const handleScpDrop = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setScpDropActive(false)
    pickScpFile(e.dataTransfer?.files)
  }, [pickScpFile])

  const handleScpPick = useCallback((e) => {
    pickScpFile(e.target?.files)
    try { e.target.value = '' } catch {}
  }, [pickScpFile])

  const loadAccounts = useCallback(async ({ silent = false } = {}) => {
    try {
      const accs = await http.getData('/accounts?batchUpload=1')
      const list = Array.isArray(accs?.data) ? accs.data : []
      const normalized = list
        .filter(c => String(c?.type || '').toLowerCase() === 'main')
        .map(c => {
          const totalMB = Number(c.storageTotalMB || 0)
          const usedMB = Number(c.storageUsedMB || 0)
          // Tope por cuenta: 95 % de su tamaño real (lo calcula el backend)
          const limitMB = Number(c.batchLimitMB) > 0
            ? Number(c.batchLimitMB)
            : (totalMB > 0 ? totalMB * ACCOUNT_MAX_USAGE_PCT : UI_ACCOUNT_LIMIT_MB)
          // MB que aún admite: ya descuenta el backup más lleno y lo encolado
          const usableFreeMB = c.batchUsableFreeMB != null && Number.isFinite(Number(c.batchUsableFreeMB))
            ? Math.max(0, Number(c.batchUsableFreeMB))
            : Math.max(0, limitMB - usedMB)
          // Libre de cada cuenta implicada (main + backups activos); un backup puede servir a varias mains
          const resources = Array.isArray(c.batchResources) && c.batchResources.length
            ? c.batchResources.map(r => ({ id: Number(r.id), freeMB: Math.max(0, Number(r.freeMB || 0)) }))
            : [{ id: Number(c.id), freeMB: usableFreeMB }]
          return {
            id: c.id,
            alias: c.alias || c.email || `Cuenta ${c.id}`,
            limitMB,
            usedMB,
            totalMB,
            usableFreeMB,
            resources,
          }
        })
        .filter(c => Number(c.id) > 0)

      const availableIds = new Set(normalized.filter((c) => c.usableFreeMB > 0).map((c) => Number(c.id)))
      setDistributionAccountIds((prev) => {
        const keep = (Array.isArray(prev) ? prev : [])
          .map((id) => Number(id))
          .filter((id) => availableIds.has(id))
        distributionAccountIdsRef.current = keep
        return keep
      })

      setCuentas(normalized)
      if (!silent) {
        setToast({ open: true, msg: 'Cuentas refrescadas con uso real.', type: 'info' })
      }
      return normalized
    } catch (e) {
      console.error('refreshBatchAccounts error', e)
      if (!silent) {
        setToast({ open: true, msg: 'No se pudo refrescar cuentas ahora.', type: 'warning' })
      }
      return null
    }
  }, [http])

  const refreshBatchAccounts = useCallback((options) => {
    if (!accountsRequest.current) {
      accountsRequest.current = loadAccounts(options).finally(() => { accountsRequest.current = null })
    }
    return accountsRequest.current
  }, [loadAccounts])

  useEffect(() => {
    async function fetchCatalogs() {
      try {
        const cats = await http.getData('/categories')
        setCategoriesCatalog(cats.data?.items || [])
        const tgs = await http.getData('/tags')
        setTagsCatalog(tgs.data?.items || [])
        await refreshBatchAccounts({ silent: true })
      } catch {}
    }
    fetchCatalogs()
  }, [http, refreshBatchAccounts])

  const fetchBatchScpCommand = useCallback(async () => {
    if (!scpIndexedFile?.name) {
      setScpCommandError('Arrastra un archivo para indexar la subida.')
      return
    }
    setScpCommandLoading(true)
    setScpCommandError('')
    try {
      const res = await http.postData('/assets/scp-command', {
        mode: 'batch',
        filename: scpIndexedFile.name,
      })
      if (res?.data?.ok && res?.data?.commands) {
        setScpCommandData(res.data)
      } else {
        setScpCommandData(null)
        setScpCommandError(res?.data?.message || 'No se pudo obtener el comando SCP')
      }
    } catch (e) {
      setScpCommandData(null)
      setScpCommandError(e?.response?.data?.message || e?.message || 'No se pudo desbloquear el comando SCP')
    } finally {
      setScpCommandLoading(false)
    }
  }, [http, scpIndexedFile])

  useEffect(() => {
    if (!scpModalOpen || !scpIndexedFile?.name) return
    if (scpCommandLoading) return
    if (scpCommandData?.commands) return
    void fetchBatchScpCommand()
  }, [scpModalOpen, scpIndexedFile, scpCommandLoading, scpCommandData, fetchBatchScpCommand])

  useEffect(() => {
    if (!scpModalOpen || !scpIndexedFile?.name) return

    let cancelled = false
    const pathRel = `batch_imports/${scpIndexedFile.name}`
    const expectedSize = Number(scpIndexedFile.size || 0)

    const poll = async () => {
      try {
        const r = await http.postData('/assets/staged-status/batch-imports', {
          paths: [pathRel],
          expectedSizes: [expectedSize],
        })
        const row = Array.isArray(r?.data?.data) ? r.data.data[0] : null
        if (cancelled || !row) return

        const sizeB = Math.max(0, Number(row.sizeB || 0))
        const rawPct = Number(row.percent)
        const pct = Number.isFinite(rawPct)
          ? Math.max(0, Math.min(100, rawPct))
          : (expectedSize > 0 ? Math.max(0, Math.min(100, Math.floor((sizeB / expectedSize) * 100))) : 0)

        const now = Date.now()
        const prev = scpProbeRef.current || { sizeB: 0, ts: 0 }
        const dt = Math.max(0, now - Number(prev.ts || 0))
        const db = Math.max(0, sizeB - Number(prev.sizeB || 0))
        const speedMBs = dt > 0 ? (db / (1024 * 1024)) / (dt / 1000) : 0

        scpProbeRef.current = { sizeB, ts: now }
        setScpUploadProbe({
          exists: !!row.exists,
          percent: pct,
          sizeB,
          speedMBs: Number.isFinite(speedMBs) ? speedMBs : 0,
          done: pct >= 100,
          error: '',
        })
      } catch {
        if (cancelled) return
        setScpUploadProbe((prev) => ({ ...prev, error: 'No se pudo leer el progreso del archivo en VPS.' }))
      }
    }

    poll()
    const id = setInterval(poll, 2000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [scpModalOpen, scpIndexedFile, http])

  const mapEstado = (status) => {
    const s = (status || '').toLowerCase()
    if (s === 'draft' || s === 'pending') return 'borrador'
    if (s === 'queued' || s === 'processing') return 'procesando'
    if (s === 'done' || s === 'completed') return 'completado'
    if (s === 'error' || s === 'failed') return 'error'
    return s
  }

  const buildFallbackDescriptions = (titleEs, titleEn) => {
    const esBase = String(titleEs || '').trim() || 'asset'
    const enBase = String(titleEn || '').trim() || esBase
    return {
      es: `Modelo STL de ${esBase}.`,
      en: `STL model of ${enBase}.`,
    }
  }

  const mapBackendItemToRow = (item) => {
    const titleEs = item.title || item.folderName
    const titleEn = item.titleEn || item.title || item.folderName
    return {
      id: item.id,
      batchId: item.batchId,
      folderName: item.folderName || '',
      nombre: titleEs,
      nombreEn: titleEn,
      categorias: item.categories || [],
      tags: item.tags || [],
      description: String(item.description || '').trim() || buildFallbackDescriptions(titleEs, titleEn).es,
      descriptionEn: String(item.descriptionEn || item.description || '').trim() || buildFallbackDescriptions(titleEs, titleEn).en,
      imagenes: item.images || [],
      cuenta: item.targetAccount || '',
      estado: mapEstado(item.status),
      pesoMB: item.pesoMB || 0,
      perfiles: item.profiles || '',
      mainStatus: item.mainStatus || 'PENDING',
      backupStatus: item.backupStatus || 'PENDING',
      mainProgress: item.mainProgress || 0,
      // Mensaje del worker: fase en curso ("Comprimiendo archivo final…") o motivo del error
      error: String(item.error || '').trim(),
      similarResults: item.similarResults ?? null,
      codex: item.codex ?? null,
      qrReview: item.qrReview ?? null,
    }
  }

  const queueRequest = useRef(0)
  const appliedQueueRequest = useRef(0)
  const fetchQueue = async ({ forceBackendDraft = false } = {}) => {
     try {
       const request = ++queueRequest.current
       const qrSequenceAtRequest = qrUpdateSequenceRef.current
       const revision = codexRevision.current
       const res = await http.getData('/batch-imports')
       if (revision !== codexRevision.current || request < appliedQueueRequest.current) return
       if (res.data?.success && res.data?.items) {
          appliedQueueRequest.current = request
          setCodexHistory(res.data.codexHistory || [])
          setCodexTrash(res.data.items.filter(item => item.codex?.state === 'discard').map(mapBackendItemToRow))
          // Filter out any items that were optimistically deleted or successfully confirmed deleted to prevent lag/cache reinsertions
          const pendingDeletes = optimisticDeletedIdsRef.current
          const confirmedDeletes = confirmedDeletedIdsRef.current
          const filteredItems = res.data.items.filter(item => 
            item.codex?.state !== 'discard' && !pendingDeletes.has(Number(item.id)) &&
            !confirmedDeletes.has(Number(item.id))
          )

          setRows(prevRows => {
             const existingMap = new Map(prevRows.map(r => [r.id, r]))
             return filteredItems.map(item => {
               const existing = existingMap.get(item.id)
               const estadoDB = mapEstado(item.status)
               const backendRow = mapBackendItemToRow(item)
               // Un GET en vuelo puede haber leído el resumen anterior a la decisión del diálogo.
               if (existing && qrRowUpdatesRef.current.get(item.id) > qrSequenceAtRequest &&
                   backendRow.qrReview != null) {
                 backendRow.qrReview = existing.qrReview
               }
               
               // Preservar ediciones locales si sigue en borrador
               if (!forceBackendDraft && existing && isEditable(existing) && existing.estado === estadoDB) {
                 const backendCats = Array.isArray(item.categories) ? item.categories : []
                 const backendTags = Array.isArray(item.tags) ? item.tags : []
                 const localCats = Array.isArray(existing.categorias) ? existing.categorias : []
                 const localTags = Array.isArray(existing.tags) ? existing.tags : []
                  const backendTitleEs = String(item.title || item.folderName || '').trim()
                  const backendTitleEn = String(item.titleEn || item.title || item.folderName || '').trim()
                  const fallbackDescriptions = buildFallbackDescriptions(backendTitleEs, backendTitleEn)
                  const backendDescription = String(item.description || '').trim() || fallbackDescriptions.es
                  const backendDescriptionEn = String(item.descriptionEn || item.description || '').trim() || fallbackDescriptions.en
                 const localDescription = String(existing.description || '').trim()
                 const localDescriptionEn = String(existing.descriptionEn || '').trim()

                 // Mantener edición local, pero no pisar sugerencias IA si local está vacío.
                 return {
                   ...existing,
                   error: String(item.error || '').trim(),
                   similarResults: item.similarResults ?? existing?.similarResults ?? null,
                   codex: backendRow.codex,
                   imagenes: backendRow.qrReview?.cover ? backendRow.imagenes : withoutExcludedImages(existing.imagenes, backendRow.qrReview?.excludedPaths),
                   qrReview: backendRow.qrReview ?? existing.qrReview ?? null,
                   categorias: localCats.length > 0 ? localCats : backendCats,
                   tags: localTags.length > 0 ? localTags : backendTags,
                   description: localDescription || backendDescription,
                   descriptionEn: localDescriptionEn || backendDescriptionEn,
                 }
               }
               
               return backendRow
             })
          })
       }
     } catch(e) { console.error('Error fetching queue', e) }
  }

  const hasPendingQrScan = rows.some((row) => ['pending', 'scanning'].includes(row.qrReview?.status))
  const fetchQueueRef = useRef(fetchQueue)
  fetchQueueRef.current = fetchQueue
  useEffect(() => {
    if (!hasPendingQrScan) return undefined
    const timer = setInterval(() => { void fetchQueueRef.current() }, 5000)
    return () => clearInterval(timer)
  }, [hasPendingQrScan])

  const rescanCandidateIds = useMemo(() => reviewRows
    .filter((row) => row.imagenes?.length > 0)
    .map((row) => row.id), [reviewRows])
  const activePhotoProgress = useMemo(() => getPhotoRescanProgress(rows), [rows])
  const trackedPhotoProgress = useMemo(() => photoRescan ? getPhotoRescanProgress(rows, photoRescan.ids) : null, [rows, photoRescan])
  const photoRescanRunning = (trackedPhotoProgress?.pending ?? 0) > 0
  const showTrackedRescan = trackedPhotoProgress?.total > 0 && (photoRescanRunning || !activePhotoProgress.pending)
  const photoProgress = showTrackedRescan ? trackedPhotoProgress : { ...activePhotoProgress, total: 0, errors: 0 }

  const handleRescanBatchPhotos = async () => {
    if (!rescanCandidateIds.length || isRequestingPhotoRescan || photoRescanRunning) return
    setIsRequestingPhotoRescan(true)
    try {
      const { data } = await http.postData('/batch-imports/photos/rescan', { itemIds: rescanCandidateIds })
      if (!data?.success) throw new Error(qrText.rescanError)
      const ids = new Set(data.itemIds)
      if (ids.size) {
        const runKey = Date.now()
        setPhotoRescan({ runKey, ids })
        try {
          sessionStorage.setItem(PHOTO_RESCAN_STORAGE_KEY, JSON.stringify({ runKey, itemIds: data.itemIds }))
        } catch {}
      }
      const sequence = ++qrUpdateSequenceRef.current
      ids.forEach((id) => qrRowUpdatesRef.current.set(id, sequence))
      setRows((current) => current.map((row) => ids.has(row.id)
        ? { ...row, qrReview: { ...row.qrReview, status: 'pending' } }
        : row))
      if (!ids.size) {
        setToast({
          open: true,
          msg: data.failedIds.length ? qrText.rescanError : qrText.batchRescanEmpty,
          type: data.failedIds.length ? 'error' : 'info',
        })
      } else {
        const queued = qrText.batchRescanQueued.replace('{count}', ids.size)
        const failed = data.failedIds.length ? qrText.batchRescanPartial.replace('{count}', data.failedIds.length) : ''
        setToast({ open: true, msg: [queued, failed].filter(Boolean).join(' '), type: failed ? 'warning' : 'success' })
      }
      void fetchQueueRef.current()
    } catch {
      setToast({ open: true, msg: qrText.rescanError, type: 'error' })
    } finally {
      setIsRequestingPhotoRescan(false)
    }
  }

  const approvePendingPhotos = async () => {
    if (!pendingBatchIds.length || approvalLock.current || isProcessing || isStoppingAll) return
    approvalLock.current = true
    setIsApprovingPendingBatch(true)
    try {
      const { data } = await http.postData('/batch-imports/photos/approve-pending', { itemIds: pendingBatchIds })
      if (!data?.success) throw new Error(data?.message || qrText.quickActionError)
      applyQrReviewChanges(data.approved)
      const summary = qrText.batchPendingApproved.replace('{count}', data.count)
      const skipped = data.skipped.length ? qrText.quickHandleSkipped.replace('{count}', data.skipped.length) : ''
      setToast({ open: true, msg: [summary, skipped].filter(Boolean).join(' '), type: skipped ? 'warning' : 'success' })
    } catch (error) {
      setToast({ open: true, msg: error.response?.data?.message || error.message || qrText.quickActionError, type: 'error' })
      return false
    } finally {
      approvalLock.current = false
      setIsApprovingPendingBatch(false)
      void fetchQueueRef.current()
    }
  }

  const batchApprovePendingButton = (
    <Tooltip title={qrText.batchApprovePendingHint}>
      <span>
        <Button
          data-qr-control
          variant="outlined"
          color="warning"
          size="small"
          startIcon={reviewMode ? undefined : <TaskAltIcon />}
          aria-label={qrText.batchApprovePending}
          loading={isApprovingPendingBatch}
          loadingPosition={reviewMode ? 'center' : 'start'}
          disabled={!pendingBatchIds.length || isProcessing || isStoppingAll}
          onClick={() => gate.track(approvePendingPhotos())}
          sx={{ whiteSpace: 'nowrap', textTransform: 'none', fontWeight: 700, ...(reviewMode && { minWidth: 24, width: 24, height: 24, p: 0 }) }}
        >
          {reviewMode ? <TaskAltIcon sx={{ fontSize: 16 }} /> : qrText.batchApprovePending}
        </Button>
      </span>
    </Tooltip>
  )

  const batchPhotoRescan = (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
      <BatchPhotoRescan
        compact={reviewMode}
        progress={photoProgress}
        runKey={showTrackedRescan ? photoRescan.runKey : 'queue'}
        text={qrText}
        requesting={isRequestingPhotoRescan}
        running={photoRescanRunning}
        disabled={!rescanCandidateIds.length || isApprovingPendingBatch}
        onRescan={handleRescanBatchPhotos}
      />
      {batchApprovePendingButton}
    </Box>
  )

  // ── Pre-cálculo de Similares en Segundo Plano ──
  const pollPrecalcStatus = useCallback(async () => {
    try {
      const res = await http.getData('/batch-imports/precalculate-similars/status')
      if (res?.data?.success && res.data.status) {
        const st = res.data.status
        setPrecalcStatus((prev) => {
          // Si acaba de terminar de correr, refrescamos la tabla con fetchQueue
          if (prev.running && !st.running) {
            void fetchQueueRef.current()
          }
          return {
            running: Boolean(st.running),
            total: Number(st.total || 0),
            processed: Number(st.processed || 0),
            currentItemId: st.currentItemId,
            currentTitle: String(st.currentTitle || ''),
            errors: Number(st.errors || 0),
          }
        })
      }
    } catch (e) {
      console.error('Error obteniendo estado de pre-cálculo de similares:', e)
    }
  }, [http])

  useEffect(() => {
    void pollPrecalcStatus()
  }, [pollPrecalcStatus])

  useEffect(() => {
    if (!precalcStatus.running) return
    const interval = setInterval(() => {
      void pollPrecalcStatus()
    }, 2500)
    return () => clearInterval(interval)
  }, [precalcStatus.running, pollPrecalcStatus])

  const handleStartPrecalculate = useCallback(async () => {
    try {
      const res = await http.postData('/batch-imports/precalculate-similars', {})
      if (res?.data?.success) {
        setPrecalcStatus((prev) => ({
          ...prev,
          running: true,
          total: Number(res.data.total || prev.total || 0),
          processed: 0,
        }))
        setTimeout(() => void pollPrecalcStatus(), 1000)
      }
    } catch (e) {
      console.error('Error iniciando pre-cálculo de similares:', e)
    }
  }, [http, pollPrecalcStatus])

  const handleStopPrecalculate = useCallback(async () => {
    try {
      const res = await http.postData('/batch-imports/precalculate-similars/stop', {})
      if (res?.data?.success) {
        setPrecalcStatus((prev) => ({ ...prev, running: false }))
        void fetchQueueRef.current()
      }
    } catch (e) {
      console.error('Error deteniendo pre-cálculo de similares:', e)
    }
  }, [http])

  // ── Estado de Metadatos IA en Segundo Plano ──
  const pollAiMetadataStatus = useCallback(async () => {
    try {
      const res = await http.getData('/batch-imports/ai-metadata/status')
      if (res?.data?.success && res.data.status) {
        const st = res.data.status
        setAiMetadataStatus((prev) => {
          // Si estaba corriendo y terminó
          if (prev.running && !st.running) {
            setIsApplyingAiMetadata(false)
            setIsRetryingAi(false)
            void fetchQueue({ forceBackendDraft: true })
            // Auto-encadenamiento: verificar inicio automático de pre-cálculo de similares
            setTimeout(() => void pollPrecalcStatus(), 1000)
            setTimeout(() => void pollPrecalcStatus(), 3000)
          } else if (!prev.running && st.running) {
            setIsApplyingAiMetadata(true)
          }
          return {
            running: Boolean(st.running),
            total: Number(st.total || 0),
            processed: Number(st.processed || 0),
            currentItemTitle: String(st.currentItemTitle || ''),
            message: String(st.message || ''),
            errors: Number(st.errors || 0),
          }
        })
      }
    } catch (e) {
      console.error('Error obteniendo estado de metadatos IA:', e)
    }
  }, [http, pollPrecalcStatus])

  useEffect(() => {
    void pollAiMetadataStatus()
  }, [pollAiMetadataStatus])

  useEffect(() => {
    if (!aiMetadataStatus.running && !isApplyingAiMetadata && !isRetryingAi) return
    const interval = setInterval(() => {
      void pollAiMetadataStatus()
    }, 2000)
    return () => clearInterval(interval)
  }, [aiMetadataStatus.running, isApplyingAiMetadata, isRetryingAi, pollAiMetadataStatus])

  useEffect(() => {
     fetchQueue()
     // Poll mientras exista cualquier item en flujo (main/backup)
     const iv = setInterval(() => {
       setRows(prevRows => {
         const hasProcessing = prevRows.some(r => {
          const st = String(r.estado || '').toLowerCase()
          const backup = String(r.backupStatus || '').toUpperCase()
          return st === 'procesando' || (st === 'completado' && (backup === 'PENDING' || backup === 'UPLOADING'))
         })
         if (hasProcessing) fetchQueue()
         return prevRows
       })
     }, 3000)
     return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    if (!watchBatchRun?.active) return

    const trackedIds = Array.isArray(watchBatchRun.trackedIds)
      ? watchBatchRun.trackedIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : []
    if (!trackedIds.length) return

    const trackedRows = rows.filter((r) => trackedIds.includes(Number(r.id)))
    if (trackedRows.length < trackedIds.length) return

    const hasInFlight = trackedRows.some(r => {
      const st = String(r.estado || '').toLowerCase()
      const backup = String(r.backupStatus || '').toUpperCase()
      return st === 'procesando' || (st === 'completado' && (backup === 'PENDING' || backup === 'UPLOADING'))
    })

    if (hasInFlight) {
      if (!watchBatchRun.sawInFlight) {
        setWatchBatchRun((prev) => ({ ...prev, sawInFlight: true }))
      }
      return
    }

    const allTerminal = trackedRows.every((r) => {
      const st = String(r.estado || '').toLowerCase()
      return st === 'completado' || st === 'error'
    })
    if (!allTerminal) return

    void successAlert('Cola finalizada', 'La cola de subidas ha finalizado.')
    setWatchBatchRun({ active: false, trackedIds: [], sawInFlight: false })
  }, [rows, watchBatchRun])

  const handleScanLocal = async () => {
    const nowTs = Date.now()
    scanTrackingSinceRef.current = nowTs
    scanTerminalToastRef.current = ''
    try {
      setScanStatus(null)
      setIsScanning(true)
      setToast({ open: true, msg: useTelegramSource
        ? 'Escaneando carpeta Telegram Organizer...'
        : 'Escaneando carpeta local uploads/batch_imports...', type: 'info' })
      const res = await http.postData(`/batch-imports/scan${useTelegramSource ? '?source=telegram' : ''}`, {}, { timeout: 0 });
      if (res.data?.success) {
        setAiRetryCandidateIds([])
        const scannedCount = Number(res.data?.scannedItemsCount || 0)
        const queuedCount = Number(res.data?.newlyQueuedCount || 0)
        setToast({
          open: true,
          msg: res.data.message || `Escaneo completo: ${scannedCount} detectados, ${queuedCount} nuevos.`,
          type: 'success'
        })
        const statusRes = await http.getData('/batch-imports/scan-status').catch(() => null)
        const scan = statusRes?.data?.scan || null
        if (scan) {
          setScanStatus(scan)
          if (Number(scan?.runId || 0) > 0) {
            scanTerminalToastRef.current = `${scan.runId}:done`
          }
        }
        setIsScanning(false)
        fetchQueue()
      } else {
        setIsScanning(false)
        setToast({ open: true, msg: `Error: ${res.data?.message}`, type: 'error' })
      }
    } catch(e) {
      if (Number(e?.response?.status) === 409) {
        const runningScan = e?.response?.data?.scan || null
        if (runningScan) {
          setScanStatus(runningScan)
          const startedAt = Number(runningScan?.startedAt || 0)
          scanTrackingSinceRef.current = startedAt > 0 ? startedAt : Date.now()
        }
        setIsScanning(true)
        setToast({
          open: true,
          msg: e?.response?.data?.message || 'Ya existe un escaneo en progreso. Mostrando estado en vivo.',
          type: 'warning'
        })
        return
      }

      const isNetworkError = !e?.response
      if (isNetworkError) {
        const statusRes = await http.getData('/batch-imports/scan-status').catch(() => null)
        const scan = statusRes?.data?.scan || null
        if (scan) {
          setScanStatus(scan)
        }
        const running = String(scan?.status || '').toLowerCase() === 'running'
        setIsScanning(running)
        setToast({
          open: true,
          msg: running
            ? 'Network Error durante el escaneo. El backend sigue procesando; mostrando progreso en vivo.'
            : 'Network Error durante el escaneo. No se pudo confirmar que siga en ejecución.',
          type: running ? 'warning' : 'error'
        })
        try {
          await fetchQueue()
          setTimeout(() => { void fetchQueue() }, 2500)
          setTimeout(() => { void fetchQueue() }, 6000)
        } catch {}
      } else {
        setIsScanning(false)
        setToast({ open: true, msg: `Excepción al escanear: ${e.response?.data?.message || e.message}`, type: 'error' })
      }
    }
  }

  useEffect(() => {
    if (!isScanning) return
    let cancelled = false

    const poll = async () => {
      try {
        const res = await http.getData('/batch-imports/scan-status')
        if (cancelled) return
        const scan = res?.data?.scan || null
        if (!scan) return

        setScanStatus(scan)

        const startedAt = Number(scan?.startedAt || 0)
        const trackingSince = Number(scanTrackingSinceRef.current || 0)
        const belongsToCurrentWatch = !trackingSince || (startedAt > 0 && startedAt >= (trackingSince - 1500))
        if (!belongsToCurrentWatch) return

        const status = String(scan?.status || '').toLowerCase()
        if (status === 'done' || status === 'error' || status === 'idle') {
          setIsScanning(false)

          const runId = Number(scan?.runId || 0)
          const toastKey = `${runId}:${status}`
          if (scanTerminalToastRef.current !== toastKey) {
            scanTerminalToastRef.current = toastKey
            if (status === 'done') {
              setToast({
                open: true,
                msg: String(scan?.message || '').trim() || 'Escaneo finalizado.',
                type: 'success',
              })
            } else if (status === 'error') {
              setToast({
                open: true,
                msg: String(scan?.message || '').trim() || 'El escaneo finalizó con error.',
                type: 'error',
              })
            }
          }

          void fetchQueue()
        }
      } catch {
        // Mantener el polling vivo para reintentar en el siguiente tick.
      }
    }

    void poll()
    const id = setInterval(() => { void poll() }, 1000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [isScanning, http])

  const scanStatusUi = useMemo(() => {
    const phase = String(scanStatus?.phase || '').toLowerCase()
    const status = String(scanStatus?.status || '').toLowerCase()
    const current = Math.max(0, Number(scanStatus?.current || 0))
    const total = Math.max(0, Number(scanStatus?.total || 0))
    const percentRaw = Number(scanStatus?.percent)
    const percent = Number.isFinite(percentRaw)
      ? Math.max(0, Math.min(100, Math.round(percentRaw)))
      : (total > 0 ? Math.round((current / total) * 100) : 0)

    const phaseLabelMap = {
      initializing: 'Inicializando',
      decompress: 'Descompresión',
      discovery: 'Discovery',
      cleanup: 'Limpieza',
      done: 'Completado',
      error: 'Error',
      idle: 'Inactivo',
    }

    const archivesDone = Math.max(0, Number(scanStatus?.counters?.archives?.done || 0))
    const archivesTotal = Math.max(0, Number(scanStatus?.counters?.archives?.total || 0))
    const foldersDone = Math.max(0, Number(scanStatus?.counters?.folders?.done || 0))
    const foldersTotal = Math.max(0, Number(scanStatus?.counters?.folders?.total || 0))
    const itemsDone = Math.max(0, Number(scanStatus?.counters?.items?.done || 0))
    const itemsTotal = Math.max(0, Number(scanStatus?.counters?.items?.total || 0))
    const updatedAtMs = Number(scanStatus?.updatedAt || 0)
    const updatedAgoSec = updatedAtMs > 0
      ? Math.max(0, Math.floor((Date.now() - updatedAtMs) / 1000))
      : null
    const staleWarnSec = 25
    const isStale = status === 'running' && Number.isFinite(updatedAgoSec) && updatedAgoSec >= staleWarnSec

    return {
      status,
      phase,
      phaseLabel: phaseLabelMap[phase] || 'Procesando',
      message: String(scanStatus?.message || '').trim(),
      current,
      total,
      percent,
      archivesDone,
      archivesTotal,
      foldersDone,
      foldersTotal,
      itemsDone,
      itemsTotal,
      updatedAgoSec,
      isStale,
    }
  }, [scanStatus, isScanning])

  const handleApplyAiMetadata = async () => {
    const ids = rows
      .filter((r) => r.estado === 'borrador' || r.estado === 'error')
      .map((r) => Number(r.id))
      .filter((n) => Number.isFinite(n) && n > 0)

    const uniqueIds = Array.from(new Set(ids))
    if (!uniqueIds.length) {
      setToast({ open: true, msg: 'No hay items borrador/error para generar metadatos IA.', type: 'info' })
      return
    }

    try {
      setIsApplyingAiMetadata(true)
      setAiMetadataStatus({
        running: true,
        total: uniqueIds.length,
        processed: 0,
        currentItemTitle: '',
        message: `Iniciando metadatos IA para ${uniqueIds.length} ítem(s)...`,
      })
      setToast({ open: true, msg: `Iniciando metadatos IA para ${uniqueIds.length} item(s)...`, type: 'info' })
      const res = await http.postData('/batch-imports/ai-metadata', { itemIds: uniqueIds }, { timeout: 0 })

      if (res.data?.success) {
        setToast({ open: true, msg: res.data?.message || 'Metadatos IA iniciados en segundo plano.', type: 'success' })
        setTimeout(() => void pollAiMetadataStatus(), 1000)
      } else {
        setIsApplyingAiMetadata(false)
        setToast({ open: true, msg: res.data?.message || 'No se pudo generar metadatos IA.', type: 'error' })
      }
    } catch (e) {
      setIsApplyingAiMetadata(false)
      setToast({ open: true, msg: `Error generando metadatos IA: ${e.response?.data?.message || e.message}`, type: 'error' })
    }
  }

  const handleRetryFailedAi = async () => {
    const ids = Array.from(new Set(aiRetryCandidateIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)))
    if (!ids.length) {
      setToast({ open: true, msg: 'No hay items fallidos de IA para reintentar.', type: 'info' })
      return
    }

    try {
      setIsRetryingAi(true)
      setAiMetadataStatus({
        running: true,
        total: ids.length,
        processed: 0,
        currentItemTitle: '',
        message: `Reintentando IA para ${ids.length} ítem(s)...`,
      })
      setToast({ open: true, msg: `Reintentando IA para ${ids.length} item(s) fallidos...`, type: 'info' })
      const res = await http.postData('/batch-imports/retry-ai', { itemIds: ids }, { timeout: 0 })

      if (res.data?.success) {
        setToast({ open: true, msg: res.data?.message || 'Reintento IA iniciado en segundo plano.', type: 'success' })
        setTimeout(() => void pollAiMetadataStatus(), 1000)
      } else {
        setIsRetryingAi(false)
        setToast({ open: true, msg: res.data?.message || 'No se pudo reintentar IA.', type: 'error' })
      }
    } catch (e) {
      setIsRetryingAi(false)
      setToast({ open: true, msg: `Error reintentando IA: ${e.response?.data?.message || e.message}`, type: 'error' })
    }
  }

  const openCreateModal = (type, rowId) => {
    setCreateModalType(type)
    setCreateModalRowId(rowId)
    setCreateModalOpen(true)
  }

  const handleMetaCreated = (item) => {
    if (!item) return
    if (createModalType === 'cat') {
      setCategoriesCatalog(prev => [...prev, item])
      if (createModalRowId !== null) {
        setRows(prev => prev.map(r => Number(r.id) === Number(createModalRowId)
          ? { ...r, categorias: [...(r.categorias || []), item] }
          : r
        ))
      }
    } else {
      setTagsCatalog(prev => [...prev, item])
      if (createModalRowId !== null) {
        setRows(prev => prev.map(r => Number(r.id) === Number(createModalRowId)
          ? { ...r, tags: [...(r.tags || []), item] }
          : r
        ))
      }
    }
    setCreateModalOpen(false)
    setCreateModalRowId(null)
    setCreateModalType('')
  }

  const patchItem = useCallback((id, changes) =>
    gate.track(http.patchData('/batch-imports/items', id, changes)), [gate, http])

  const handleCuentaChange = useCallback(async (rowId, value) => {
    if (distributionLock.current) {
      setToast({ open: true, msg: uploadText.distributing, type: 'info' })
      return
    }
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, cuenta: value } : r))

    if (rowId) {
      try {
        await patchItem(rowId, {
          targetAccount: value ? Number(value) : null
        })
      } catch (e) {
        console.error('Error saving account to DB:', e)
      }
    }
  }, [patchItem, uploadText])

  const clearAccounts = async () => {
    const currentRows = rowsRef.current
    setRows(current => current.map((r) => {
      const st = String(r?.estado || '').toLowerCase()
      if (st === 'borrador' || st === 'error') {
        return { ...r, cuenta: '' }
      }
      return r
    }))
    setDistributionAccountIds([])
    distributionAccountIdsRef.current = []
    distributionSelectionDirtyRef.current = false

    const itemsToClear = currentRows.filter(r => {
      const st = String(r?.estado || '').toLowerCase()
      return st === 'borrador' || st === 'error'
    })

    if (itemsToClear.length > 0) {
      try {
        const payloadItems = itemsToClear.map(row => ({
          id: row.id,
          targetAccount: null
        }))
        const { data } = await http.postData('/batch-imports/items-bulk', { items: payloadItems })
        if (!data?.success) throw new Error(data?.message || qrText.batchSaveFailed)
        setToast({ open: true, msg: 'Cuentas desasignadas de todos los assets y guardado en la BD.', type: 'success' })
      } catch (e) {
        console.error('Error al guardar desasignación en BD:', e)
        setToast({ open: true, msg: 'Cuentas desasignadas localmente, pero falló al guardar en la BD.', type: 'error' })
        return false
      }
    } else {
      setToast({ open: true, msg: 'No hay cuentas que desasignar.', type: 'info' })
    }
  }

  const handleNombreChange = useCallback((rowId, value) => {
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, nombre: value } : r))
  }, [])

  const handleNombreEnChange = useCallback((rowId, value) => {
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, nombreEn: value } : r))
  }, [])

  const handleDescriptionChange = useCallback((rowId, value) => {
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, description: value } : r))
  }, [])

  const handleDescriptionEnChange = useCallback((rowId, value) => {
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, descriptionEn: value } : r))
  }, [])

  const handleSaveRow = useCallback(async (rowId, showToast = false) => {
    const row = rowsRef.current.find(r => Number(r?.id || 0) === Number(rowId))
    if (!row || !row.id) return
    try {
      await patchItem(row.id, {
        title: row.nombre,
        titleEn: row.nombreEn,
        description: row.description,
        descriptionEn: row.descriptionEn,
        categories: row.categorias,
        tags: row.tags
      })
      if (showToast) {
        setToast({ open: true, msg: `Fila "${row.nombre}" guardada correctamente.`, type: 'success' })
      }
    } catch (e) {
      console.error('Error saving row:', e)
      setToast({ open: true, msg: 'Error al guardar los cambios de la fila.', type: 'error' })
    }
  }, [patchItem])

  const handleQuickAdultos = useCallback(async (rowId) => {
    const currentRow = rowsRef.current.find(r => Number(r?.id || 0) === Number(rowId))
    if (!currentRow || !currentRow.id) return

    const currentTags = Array.isArray(currentRow.tags) ? [...currentRow.tags] : []
    const hasAdultos = currentTags.some(t => {
      if (typeof t === 'string') return t.trim().toLowerCase() === 'adultos'
      return [t.slug, t.name, t.es, t.en, t.nameEn].some(f => typeof f === 'string' && f.trim().toLowerCase() === 'adultos')
    })

    if (!hasAdultos) {
      const adultTag = { id: 0, name: 'Adultos', nameEn: 'Adults', slug: 'adultos', slugEn: 'adults' }
      const nextTags = [...currentTags, adultTag]

      setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, tags: nextTags } : r))

      try {
        await patchItem(currentRow.id, {
          tags: nextTags
        })
        setToast({ open: true, msg: 'Marcado como Adultos exitosamente.', type: 'success' })
      } catch (e) {
        console.error('Error marking as adult:', e)
        setToast({ open: true, msg: 'Error al marcar como Adultos en la BD.', type: 'error' })
      }
    }
  }, [patchItem])

  const handleGenerateSingleDescription = useCallback(async (rowId) => {
    const row = rowsRef.current.find(r => Number(r?.id || 0) === Number(rowId))
    if (!row || !row.id) return

    setIsApplyingAiMetadata(true)
    setToast({ open: true, msg: `Generando metadatos IA para "${row.nombre}"...`, type: 'info' })

    try {
      const res = await http.postData('/batch-imports/ai-metadata', { itemIds: [Number(row.id)] }, { timeout: 0 })
      if (res.data?.success) {
        setToast({ open: true, msg: `Metadatos IA generados para "${row.nombre}" con éxito.`, type: 'success' })
        await fetchQueue({ forceBackendDraft: true })
      } else {
        setToast({ open: true, msg: res.data?.message || 'No se pudo generar metadatos IA.', type: 'error' })
      }
    } catch (e) {
      console.error(e)
      setToast({ open: true, msg: `Error generando metadatos IA: ${e.response?.data?.message || e.message}`, type: 'error' })
    } finally {
      setIsApplyingAiMetadata(false)
    }
  }, [http, fetchQueue])

  const handleCategoriasChange = useCallback(async (rowId, value) => {
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, categorias: value } : r))

    if (rowId) {
      try {
        await patchItem(rowId, {
          categories: value
        })
      } catch (e) {
        console.error('Error saving categories:', e)
      }
    }
  }, [patchItem])

  const handleTagsChange = useCallback(async (rowId, value) => {
    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, tags: value } : r))

    if (rowId) {
      try {
        await patchItem(rowId, {
          tags: value
        })
      } catch (e) {
        console.error('Error saving tags:', e)
      }
    }
  }, [patchItem])

  // ── Pincel: categorías/tags extra que se suman a lo que puso la IA ──
  const [brushCategories, setBrushCategories] = useState([])
  const [brushTags, setBrushTags] = useState([])
  const brushLoadedRef = useRef(false)

  useEffect(() => {
    setBrushCategories(readBrushStorage('categories'))
    setBrushTags(readBrushStorage('tags'))
  }, [])

  useEffect(() => {
    if (!brushLoadedRef.current) {
      brushLoadedRef.current = true
      return
    }
    try {
      window.localStorage.setItem(BRUSH_STORAGE_KEY, JSON.stringify({ categories: brushCategories, tags: brushTags }))
    } catch { /* storage no disponible */ }
  }, [brushCategories, brushTags])

  const brushCatKeys = useMemo(() => new Set(brushCategories.map(brushKey).filter(Boolean)), [brushCategories])
  const brushTagKeys = useMemo(() => new Set(brushTags.map(brushKey).filter(Boolean)), [brushTags])

  const brushedCount = useMemo(
    () => rows.filter(r => rowHasBrush(r, brushCatKeys, brushTagKeys)).length,
    [rows, brushCatKeys, brushTagKeys]
  )

  // toggle=true: si la fila ya tiene el pincel, se lo quita. Shift+D usa toggle=false (solo añade).
  const applyBrushToRow = useCallback(async (rowId, { toggle = false } = {}) => {
    const row = rowsRef.current.find(r => Number(r?.id || 0) === Number(rowId))
    if (!row || !row.id) return
    if (row.estado === 'completado' || row.estado === 'procesando') return
    if (!brushCatKeys.size && !brushTagKeys.size) {
      setToast({ open: true, msg: 'El pincel está vacío: elige categorías o tags en el panel morado.', type: 'warning' })
      return
    }

    const currentCats = Array.isArray(row.categorias) ? row.categorias : []
    const currentTags = Array.isArray(row.tags) ? row.tags : []
    const removing = toggle && rowHasBrush(row, brushCatKeys, brushTagKeys)

    let nextCats
    let nextTags
    if (removing) {
      nextCats = currentCats.filter(c => !brushCatKeys.has(brushKey(c)))
      nextTags = currentTags.filter(t => !brushTagKeys.has(brushKey(t)))
    } else {
      const catKeys = new Set(currentCats.map(brushKey))
      const tagKeys = new Set(currentTags.map(brushKey))
      nextCats = [...currentCats, ...brushCategories.filter(c => !catKeys.has(brushKey(c)))]
      nextTags = [...currentTags, ...brushTags.filter(t => !tagKeys.has(brushKey(t)))]
    }

    setRows(prev => prev.map(r => Number(r?.id || 0) === Number(rowId) ? { ...r, categorias: nextCats, tags: nextTags } : r))

    try {
      await patchItem(row.id, { categories: nextCats, tags: nextTags })
    } catch (e) {
      console.error('Error applying brush:', e)
      setToast({ open: true, msg: 'Error al guardar el pincel en la BD.', type: 'error' })
    }
  }, [patchItem, brushCategories, brushTags, brushCatKeys, brushTagKeys])

  const coverSaving = useRef(new Set())
  const savePrimaryImage = useCallback(async (rowId, imageIdx) => {
    const row = rowsRef.current.find(r => r.id === rowId)
    const path = row?.imagenes?.[imageIdx]
    if (!path || !imageIdx || coverSaving.current.has(rowId)) return
    coverSaving.current.add(rowId)
    try {
      const { data } = await http.postData('/batch-imports/items/' + rowId + '/qr', { action: 'cover', path })
      if (!data?.review) throw Error(data?.message || 'No se pudo guardar la portada')
      codexRevision.current++
      applyQrReviewChanges([{ itemId: rowId, review: data.review }])
      setRows(prev => prev.map(r => r.id === rowId && r.imagenes.includes(path)
        ? { ...r, imagenes: [path, ...r.imagenes.filter(p => p !== path)] } : r))
      setToast({ open: true, msg: 'Portada guardada', type: 'success' })
    } catch (e) {
      setToast({ open: true, msg: e.response?.data?.message || e.message, type: 'error' })
      return false
    } finally {
      coverSaving.current.delete(rowId)
    }
  }, [http, applyQrReviewChanges])

  const handleSetPrimaryImage = useCallback((rowId, index) =>
    gate.track(savePrimaryImage(rowId, index)), [gate, savePrimaryImage])

  const saveGalleryExclusion = useCallback(async (rowId, path) => {
    const response = await http.postData('/batch-imports/items/' + rowId + '/gallery-exclusions', { path })
    if (!response?.data?.success || !response.data.review) {
      throw new Error(response?.data?.message || qrText.removeError)
    }
    handleQrReviewChange(rowId, response.data.review)
    return response.data.review
  }, [http, handleQrReviewChange, qrText])

  const excludeGalleryImage = useCallback((rowId, path) =>
    gate.track(saveGalleryExclusion(rowId, path)), [gate, saveGalleryExclusion])

  const handleDeleteImage = useCallback(async (rowId, imageIdx) => {
    const row = rowsRef.current.find(entry => entry.id === rowId)
    const path = row?.imagenes?.[imageIdx]
    if (!path) return
    if (!await confirmAlert(qrText.removePhoto, qrText.removeDescription, qrText.removePhoto, qrText.cancel, 'warning')) return
    try {
      await excludeGalleryImage(rowId, path)
    } catch (error) {
      setToast({ open: true, msg: error.response?.data?.message || error.message || qrText.removeError, type: 'error' })
    }
  }, [excludeGalleryImage, qrText])

  const postDecision = useCallback(async (id, action, version) => {
    const { data } = await http.postData('/batch-imports/items/' + id + '/codex', { action, version })
    if (!data?.codex) throw Error(data?.message || 'No se pudo guardar la decisión')
    return data.codex
  }, [http])

  const updateCodex = useCallback(async (row, action) => {
    const codex = await postDecision(row.id, action, row.codex.version)
    codexRevision.current++
    const updated = { ...row, codex }
    setRows(prev => action === 'discard' ? prev.filter(r => r.id !== row.id)
      : prev.some(r => r.id === row.id) ? prev.map(r => r.id === row.id ? { ...r, codex } : r) : [updated, ...prev])
    setCodexTrash(prev => action === 'discard' ? [updated, ...prev] : prev.filter(r => r.id !== row.id))
    return updated
  }, [postDecision])

  const saveCodex = useCallback((row, action) =>
    gate.track(updateCodex(row, action)), [gate, updateCodex])

  const groupSelection = useMemo(() => onlyDoubts ? reviewSelection(visibleRows) : [], [onlyDoubts, visibleRows])
  const saveGroup = useCallback(async (selection, action) => {
    if (!selection.length || groupLock.current || decisionPending.current.size || isProcessing) return
    groupLock.current = true
    setUndoDecision(null)
    setSavingGroup({ total: selection.length, done: 0 })
    try {
      await gate.track((async () => {
        const saved = await saveReviewSelection(selection, action, postDecision,
          done => setSavingGroup({ total: selection.length, done }))
        codexRevision.current++
        setRows(prev => prev.map(row => {
          const result = saved.get(row.id)
          return result && result.version === row.codex?.version ? { ...row, codex: result.codex } : row
        }))
        if (action === 'keep' && saved.size) {
          setUndoDecision({ group: Array.from(saved, ([id, r]) => ({ id, version: r.codex.version })) })
        } else if (action === 'review' && saved.size) {
          setOnlyPhotos(false)
          setOnlyDoubts(true)
        }
        const failed = selection.length - saved.size
        const message = (action === 'keep' ? uploadText.keptGroup : uploadText.restoredGroup).replace('{count}', saved.size)
        setToast({ open: true, msg: failed ? message + ' · ' + uploadText.groupConflicts.replace('{count}', failed) : message,
          type: failed ? 'warning' : 'success' })
        if (failed) await fetchQueueRef.current()
        return !failed
      })())
    } finally {
      groupLock.current = false
      setSavingGroup(null)
    }
  }, [gate, isProcessing, postDecision, uploadText])

  const decideDoubt = useCallback(async (rowId, action = 'keep', undo = false) => {
    if (groupLock.current) return
    if (undo && undoDecision?.group) return saveGroup(undoDecision.group, 'review')
    const row = undo ? undoDecision?.row : rowsRef.current.find(r => r.id === rowId)
    if (!row || decisionPending.current.has(row.id) || (!undo && row.codex?.state !== 'review')) return
    decisionPending.current.add(row.id)
    try {
      const updated = await saveCodex(row, action)
      const entries = visibleEntriesRef.current
      const index = entries.findIndex(e => e.row.id === row.id)
      if (undo) nextDoubt.current = row.id
      else if (index >= 0 && (onlyDoubts || action === 'discard')) {
        nextDoubt.current = entries[index + 1]?.row.id ?? entries[index - 1]?.row.id ?? 0
      }
      setUndoDecision(undo ? null : { row: updated })
    } catch (error) {
      setToast({ open: true, type: 'error', msg: error.response?.data?.message || 'No se guardó la decisión. Actualiza el lote.' })
    } finally {
      decisionPending.current.delete(row.id)
    }
  }, [onlyDoubts, saveCodex, undoDecision, saveGroup])

  const handleRemoverFila = useCallback(async (rowId, options = {}) => {
    const nextFocusId = Number(options?.nextFocusId || 0)
    const currentRows = rowsRef.current
    const row = currentRows.find(r => Number(r?.id || 0) === Number(rowId))
    if (!row || !row.id) return
    if (row.codex?.state === 'review') return decideDoubt(row.id, 'discard')
    const rowIdNum = Number(row.id)

    // Register this ID so fetchQueue polling won't reinsert it while the DELETE is in flight
    optimisticDeletedIdsRef.current.add(rowIdNum)

    // Optimistic Update: remove row using functional setState to always operate on the latest state
    setRows(prev => prev.filter(r => Number(r?.id || 0) !== rowIdNum))

    // Optimistic Similarity Filter: immediately remove the deleted row from all similarity lists in the cache
    const backupSimilarityMap = similarityMapRef.current
    setSimilarityMap(prev => {
      const next = { ...prev }
      for (const key of Object.keys(next)) {
        if (next[key]?.items) {
          next[key] = {
            ...next[key],
            items: next[key].items.filter(item => Number(item.id) !== rowIdNum)
          }
        }
      }
      similarityMapRef.current = next // Synchronously update ref
      return next
    })

    const currentSelectedId = similaritySelectedIdRef.current
    if (Number(currentSelectedId || 0) === rowIdNum) {
      if (nextFocusId > 0) {
        setSimilaritySelectedId(nextFocusId)
        // Find the next row from the CURRENT rows (before optimistic removal) to start similarity check
        const nextRow = currentRows.find((r) => Number(r?.id || 0) === nextFocusId)
        if (nextRow) void startSimilarityCheck(nextRow)
      } else {
        setSimilaritySelectedId(null)
      }
    }

    try {
      const res = await http.deleteData('/batch-imports/items', row.id)
      // Unregister from optimistic delete set — backend has confirmed
      optimisticDeletedIdsRef.current.delete(rowIdNum)
      if (res.data?.success) {
        confirmedDeletedIdsRef.current.add(rowIdNum)
        setToast({ open: true, msg: 'Asset eliminado correctamente', type: 'success' })
      } else {
        setToast({ open: true, msg: `Error: ${res.data?.message || 'No se pudo eliminar'}`, type: 'error' })
        // Restore: re-fetch from backend for clean state instead of using stale backup
        fetchQueue()
        setSimilarityMap(backupSimilarityMap)
      }
    } catch (e) {
      console.error(e)
      // Unregister from optimistic delete set — failed, restore everything
      optimisticDeletedIdsRef.current.delete(rowIdNum)
      setToast({ open: true, msg: 'Error de red al eliminar el asset', type: 'error' })
      // Restore: re-fetch from backend for clean state
      fetchQueue()
      setSimilarityMap(backupSimilarityMap)
    }
  }, [startSimilarityCheck, http, setToast, fetchQueue, decideDoubt])

  const deleteFocusedReviewItem = useCallback(async () => {
    if (!reviewMode) return
    const currentEntries = visibleEntriesRef.current
    const currentSelectedId = similaritySelectedIdRef.current
    const ids = currentEntries.map((entry) => Number(entry?.row?.id || 0)).filter((n) => Number.isFinite(n) && n > 0)
    if (!ids.length) return
    const currentIdx = ids.findIndex((id) => id === Number(currentSelectedId || 0))
    if (currentIdx < 0) return
    const targetId = ids[currentIdx]
    if (!targetId) return

    const nextFocusId = ids[currentIdx + 1] || ids[currentIdx - 1] || null
    await handleRemoverFila(targetId, { nextFocusId })
  }, [reviewMode, handleRemoverFila])

  useEffect(() => {
    if (!reviewMode || qrReviewRow || codexOpen) return

    const onKeyDown = (ev) => {
      if (ev.target?.closest?.('[data-qr-control]')) return
      const tag = String(ev?.target?.tagName || '').toLowerCase()
      const isEditable = Boolean(ev?.target?.isContentEditable) || ['input', 'textarea', 'select'].includes(tag)
      if (isEditable) return

      const key = String(ev?.key || '').toLowerCase()
      if (ev.ctrlKey && key === 'z' && undoDecision) {
        ev.preventDefault()
        if (!ev.repeat) void decideDoubt(null, 'review', true)
      } else if (onlyDoubts && (ev.code === 'Space' || key === 'x' || key === 'f')) {
        ev.preventDefault()
        if (!ev.repeat) void decideDoubt(similaritySelectedIdRef.current, ev.code === 'Space' ? 'keep' : 'discard')
      } else if (key === 'd' && ev.shiftKey) {
        ev.preventDefault()
        const currentId = similaritySelectedIdRef.current
        if (currentId) void applyBrushToRow(currentId)
        moveReviewFocus(1)
      } else if (key === 'd') {
        ev.preventDefault()
        moveReviewFocus(1)
      } else if (key === 'a') {
        ev.preventDefault()
        moveReviewFocus(-1)
      } else if (key === 'f') {
        ev.preventDefault()
        void deleteFocusedReviewItem()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [reviewMode, qrReviewRow, moveReviewFocus, deleteFocusedReviewItem, applyBrushToRow, onlyDoubts, decideDoubt, undoDecision, codexOpen])

  const handleRetryWithOtherProxy = async (row) => {
    const id = Number(row?.id || 0)
    if (!id) return
    try {
      const res = await http.postData(`/batch-imports/items/${id}/retry-proxy`, {})
      if (res.data?.success) {
        setToast({ open: true, msg: 'Cancelando subida actual y cambiando a otro proxy...', type: 'warning' })
        fetchQueue()
      } else {
        setToast({ open: true, msg: res.data?.message || 'No se pudo forzar cambio de proxy', type: 'error' })
      }
    } catch (e) {
      setToast({ open: true, msg: `Error al cambiar proxy: ${e.message}`, type: 'error' })
    }
  }

  const activeUploadingRow = useMemo(() => {
    return rows.find((r) => {
      const main = String(r?.mainStatus || '').toUpperCase()
      const backup = String(r?.backupStatus || '').toUpperCase()
      return main === 'UPLOADING' || backup === 'UPLOADING'
    }) || null
  }, [rows])

  const handleRotateProxyGlobal = async () => {
    if (!activeUploadingRow) {
      setToast({ open: true, msg: 'No hay ninguna subida activa para rotar proxy.', type: 'warning' })
      return
    }
    await handleRetryWithOtherProxy(activeUploadingRow)
  }

  const mainProgressStats = useMemo(() => {
    const eligible = rows.filter((r) => String(r.estado || '').toLowerCase() !== 'borrador')
    const total = eligible.length
    if (!total) return { total: 0, pct: 0, ok: 0, error: 0, uploading: 0, totalMb: 0, doneMb: 0 }

    let units = 0
    let ok = 0
    let error = 0
    let uploading = 0
    // MB subidos / totales (las filas en error no cuentan como subidas)
    let totalMb = 0
    let doneMb = 0

    for (const r of eligible) {
      const st = String(r.mainStatus || 'PENDING').toUpperCase()
      const mb = Math.max(0, Number(r.pesoMB || 0))
      totalMb += mb
      if (st === 'OK') {
        ok += 1
        units += 1
        doneMb += mb
      } else if (st === 'ERROR') {
        error += 1
        units += 1
      } else if (st === 'UPLOADING') {
        uploading += 1
        const p = Math.max(0, Math.min(100, Number(r.mainProgress || 0)))
        units += p / 100
        doneMb += mb * (p / 100)
      }
    }

    return {
      total,
      pct: Math.round((units / total) * 100),
      ok,
      error,
      uploading,
      totalMb,
      doneMb,
    }
  }, [rows])

  const backupProgressStats = useMemo(() => {
    const eligible = rows.filter((r) => {
      const isDraft = String(r.estado || '').toLowerCase() === 'borrador'
      const backup = String(r.backupStatus || 'PENDING').toUpperCase()
      return !isDraft && backup !== 'N/A'
    })
    const total = eligible.length
    if (!total) return { total: 0, pct: 0, ok: 0, error: 0, uploading: 0, totalMb: 0, doneMb: 0 }

    let units = 0
    let ok = 0
    let error = 0
    let uploading = 0
    // El backup no reporta progreso por fila: lo que está subiendo cuenta como mitad
    let totalMb = 0
    let doneMb = 0

    for (const r of eligible) {
      const st = String(r.backupStatus || 'PENDING').toUpperCase()
      const mb = Math.max(0, Number(r.pesoMB || 0))
      totalMb += mb
      if (st === 'OK') {
        ok += 1
        units += 1
        doneMb += mb
      } else if (st === 'ERROR') {
        error += 1
        units += 1
      } else if (st === 'UPLOADING') {
        uploading += 1
        units += 0.5
        doneMb += mb * 0.5
      }
    }

    return {
      total,
      pct: Math.round((units / total) * 100),
      ok,
      error,
      uploading,
      totalMb,
      doneMb,
    }
  }, [rows])

  const rowsPendingDistribution = useMemo(() => {
    return rows.filter((r) => {
      const st = String(r?.estado || '').toLowerCase()
      return st !== 'completado' && st !== 'procesando'
    })
  }, [rows])

  const minPendingAssetMb = useMemo(() => {
    const sizes = rowsPendingDistribution
      .map((r) => Math.max(0, Number(r?.pesoMB || 0)))
      .filter((n) => n > 0)
    if (!sizes.length) return 0
    return Math.min(...sizes)
  }, [rowsPendingDistribution])

  const accountSelectionMeta = useMemo(() => {
    const selectedSet = new Set(
      (Array.isArray(distributionAccountIds) ? distributionAccountIds : [])
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0)
    )

    const minRequiredFreeMb = Math.max(0, Math.max(Number(minPendingAssetMb || 0), MIN_SELECTOR_FREE_MB))

    const enriched = (Array.isArray(cuentas) ? cuentas : []).map((c) => {
      const usedMb = Math.max(0, Number(c?.usedMB || 0))
      const usableFreeMb = Math.max(0, Number(c?.usableFreeMB || 0))
      const checked = selectedSet.has(Number(c?.id || 0))
      // Aparece solo si le cabe al menos el asset pendiente más chico
      const canFitMinPending = usableFreeMb > 0 && usableFreeMb >= minRequiredFreeMb
      return {
        ...c,
        usedMb,
        usableFreeMb,
        checked,
        canFitMinPending,
      }
    })

    const selectable = enriched
      .filter((c) => c.canFitMinPending || (c.checked && c.usableFreeMb > 0))
      .sort((a, b) => a.usableFreeMb - b.usableFreeMb)
    const selectableIdSet = new Set(selectable.map((c) => Number(c.id)))
    const blockedCount = Math.max(0, enriched.length - selectable.length)

    return {
      selectable,
      selectableIdSet,
      blockedCount,
      minRequiredFreeMb,
    }
  }, [cuentas, distributionAccountIds, minPendingAssetMb])

  // --- LOGICA DE AUTO DISTRIBUCION ---
  // selectUsedAccounts: al terminar, marca en "Cuentas destino" las cuentas que se usaron (botón Auto distribuir).
  const changeDistribution = async (operation) => {
    if (isProcessing || distributionLock.current) return
    distributionLock.current = true
    setIsDistributing(true)
    try {
      await gate.track(operation())
    } catch (error) {
      setToast({ open: true, msg: error.response?.data?.message || uploadText.distributionFailed, type: 'error' })
    } finally {
      distributionLock.current = false
      setIsDistributing(false)
    }
  }

  const distributeAccounts = async ({ preferredAccountIds = [], selectUsedAccounts = false } = {}) => {
    const freshAccounts = await refreshBatchAccounts({ silent: true })
    if (!Array.isArray(freshAccounts) || freshAccounts.length === 0) {
      setToast({ open: true, msg: uploadText.noAccounts, type: 'warning' })
      return false
    }

    const preferredSet = new Set(
      (Array.isArray(preferredAccountIds) ? preferredAccountIds : [])
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0)
    )

    const currentRows = rowsRef.current
    const pendingRows = currentRows.filter(isEditable)

    if (!pendingRows.length) {
      setToast({ open: true, msg: 'No hay items en borrador/error para redistribuir.', type: 'info' })
      return false
    }

    const minPendingMb = pendingRows
      .map((r) => Math.max(0, Number(r?.pesoMB || 0)))
      .filter((n) => n > 0)
      .reduce((min, n) => Math.min(min, n), Number.POSITIVE_INFINITY)
    const minRequiredFreeMb = Math.max(
      MIN_SELECTOR_FREE_MB,
      Number.isFinite(minPendingMb) ? Math.max(0, Number(minPendingMb || 0)) : 0
    )

    // Libre de cada cuenta implicada (main o backup), tope 95 % real y cola ya descontados.
    // Se lleva por cuenta física para que un backup compartido no se llene entre varias mains.
    const resourceFreeMb = new Map()
    for (const c of freshAccounts) {
      for (const r of (c.resources || [])) {
        if (!resourceFreeMb.has(r.id)) resourceFreeMb.set(r.id, Math.max(0, Number(r.freeMB || 0)))
      }
    }
    // Lo que aún admite una main = el menor libre entre ella y sus backups
    const remainingOf = (a) => (a.resources || []).reduce(
      (min, r) => Math.min(min, resourceFreeMb.get(r.id) ?? 0),
      Number.POSITIVE_INFINITY
    )

    let accountsStatus = freshAccounts
      .filter((a) => (a.resources || []).length > 0)
      .filter((a) => remainingOf(a) > 0 && remainingOf(a) >= minRequiredFreeMb)

    if (preferredSet.size > 0) {
      accountsStatus = accountsStatus.filter((a) => preferredSet.has(Number(a.id)))
    }

    if (accountsStatus.length === 0) {
      setToast({
        open: true,
        msg: preferredSet.size > 0
          ? `Las cuentas seleccionadas no cumplen el mínimo libre (${(minRequiredFreeMb / 1024).toFixed(2)} GB).`
          : `No hay cuentas con espacio suficiente. Mínimo requerido: ${(minRequiredFreeMb / 1024).toFixed(2)} GB libres.`,
        type: 'warning',
      })
      return false
    }

    const candidatesBySize = pendingRows
      .map(row => ({ id: row.id, pesoMb: Math.max(0, Number(row.pesoMB || 0)) }))
      .sort((a, b) => b.pesoMb - a.pesoMb)

    let unassignedCount = 0
    let unassignedMb = 0
    const usedAccountIds = new Set()

    const assignments = new Map()
    for (const { id, pesoMb } of candidatesBySize) {
      // Entre las cuentas donde cabe, la que quede más justa (se llenan primero las más ocupadas)
      const fitCandidates = accountsStatus
        .map((a) => ({ a, remaining: remainingOf(a) }))
        .filter((x) => pesoMb <= x.remaining)
        .sort((x, y) => x.remaining - y.remaining)

      const bestAccount = fitCandidates[0]?.a

      if (bestAccount) {
        assignments.set(id, bestAccount.id)
        usedAccountIds.add(Number(bestAccount.id))
        for (const r of bestAccount.resources) {
          resourceFreeMb.set(r.id, Math.max(0, (resourceFreeMb.get(r.id) ?? 0) - pesoMb))
        }
      } else {
        assignments.set(id, '')
        unassignedCount++
        unassignedMb += pesoMb
      }
    }

    const items = Array.from(assignments, ([id, account]) => ({ id, targetAccount: Number(account) || null }))
    const { data } = await http.postData('/batch-imports/items-bulk', { items })
    if (!data?.success) throw new Error(data?.message || qrText.batchSaveFailed)
    // El reparto solo modifica la cuenta. Conserva las fotos y decisiones recibidas mientras se guardaba.
    setRows(current => current.map(row => isEditable(row) && assignments.has(row.id)
      ? { ...row, cuenta: assignments.get(row.id) }
      : row))

    if (selectUsedAccounts) {
      const usedIds = Array.from(usedAccountIds)
      distributionAccountIdsRef.current = usedIds
      setDistributionAccountIds(usedIds)
    }

    const assignedCount = candidatesBySize.length - unassignedCount
    const summaryMsg = `${assignedCount} assets repartidos en ${usedAccountIds.size} cuenta(s)` +
      (unassignedCount > 0
        ? ` · Faltaron ${unassignedCount} assets (${(unassignedMb / 1024).toFixed(2)} GB) por falta de espacio: quedaron sin asignar.`
        : '.')

    const doubts = rowsRef.current.filter(isDoubt).length
    const hint = doubts ? ' · ' + uploadText.doubts.replace('{count}', doubts) : ''
    setToast({ open: true, msg: summaryMsg + hint, type: unassignedCount || doubts ? 'warning' : 'success' })
  }

  const handleAutoDistribute = options => changeDistribution(() => distributeAccounts(options))
  const handleClearAccounts = () => changeDistribution(clearAccounts)

  const handleDistributionAccountsChange = (event) => {
    const rawValue = event?.target?.value
    const list = Array.isArray(rawValue) ? rawValue : []
    const normalized = Array.from(new Set(
      list
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0 && accountSelectionMeta.selectableIdSet.has(n))
    ))
    distributionSelectionDirtyRef.current = true
    distributionAccountIdsRef.current = normalized
    setDistributionAccountIds(normalized)
  }

  useEffect(() => {
    const allowed = accountSelectionMeta.selectableIdSet
    setDistributionAccountIds((prev) => {
      const pruned = (Array.isArray(prev) ? prev : [])
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0 && allowed.has(n))
      
      // ROMPEMOS EL BUCLE INFINITO DE REACT
      if (pruned.length === prev.length && pruned.every((val, i) => val === prev[i])) {
        return prev
      }

      distributionAccountIdsRef.current = pruned
      return pruned
    })
  }, [accountSelectionMeta.selectableIdSet])

  const handleDistributionSelectorClose = () => {
    if (!distributionSelectionDirtyRef.current) return
    distributionSelectionDirtyRef.current = false
    const selected = distributionAccountIdsRef.current
    if (!Array.isArray(selected) || selected.length === 0) {
      setToast({ open: true, msg: 'Sin selección de cuentas: no se redistribuyó.', type: 'info' })
      return
    }
    void handleAutoDistribute({ preferredAccountIds: selected })
  }

  const handleDistributionSelectorOpen = () => {
    void refreshBatchAccounts({ silent: true })
  }

  const handleOpenPerfilModal = (rowId) => {
    setSelectedRowIdPerfil(rowId)
    setProfilesModalOpen(true)
  }

  const handleApplyProfileToRow = (profile) => {
    if (selectedRowIdPerfil === null) return
    setRows(prev => prev.map(r => {
      if (Number(r.id) !== Number(selectedRowIdPerfil)) return r
      return {
        ...r,
        categorias: (profile.categories || []).map(slug => {
          return categoriesCatalog.find(c => c.slug === slug) || { slug, name: slug }
        }),
        tags: (profile.tags || []).map(slug => {
          return tagsCatalog.find(t => t.slug === slug) || { slug, name: slug }
        }),
        perfiles: profile.name
      }
    }))
    setProfilesModalOpen(false)
    setSelectedRowIdPerfil(null)
  }

  const doubts = batchPlan.doubts.length
  const photoCount = batchPlan.photoCount

  // Mantener el diálogo al día cuando el escáner termina por su cuenta.
  useEffect(() => {
    if (!rejectedQrReview.length || qrBlockedReviewId != null) return
    const previous = new Set(rejectedQrReview.map(item => Number(item.itemId)))
    const current = batchPlan.blockedPhotos.filter(item => previous.has(item.itemId))
    if (current.length === rejectedQrReview.length && current.every((item, index) =>
      item.itemId === rejectedQrReview[index].itemId && item.status === rejectedQrReview[index].status &&
      item.pending === rejectedQrReview[index].pending)) return
    setRejectedQrReview(current)
    if (!current.length) setQrBlockedDialogOpen(false)
  }, [batchPlan, qrBlockedReviewId, rejectedQrReview])


  const missingText = Object.entries(batchPlan.missing)
    .filter(([, count]) => count)
    .map(([key, count]) => uploadText[key].replace('{count}', count))
    .join(' · ')
  const doubtText = doubts ? uploadText.doubts.replace('{count}', doubts) : ''
  const blockedText = photoCount ? uploadText.photos.replace('{count}', photoCount) : ''
  const pendingText = [doubtText, blockedText, missingText].filter(Boolean).join(' · ')

  const showDoubts = () => {
    setQrFocus(null)
    setSummaryFilter('all')
    nextDoubt.current = 0
    setOnlyPhotos(false)
    setOnlyDoubts(true)
    summaryRef.current?.scrollIntoView({ block: 'center' })
  }

  const showBlockedPhotos = (blocked) => {
    setRejectedQrReview(blocked)
    setQrBlockedDialogOpen(true)
    void fetchQueueRef.current()
  }

  const handleProcessBatch = () => {
    if (isStoppingAll || isProcessing || onlyDoubts || onlyPhotos || !gate.request(rows)) return
    setIsProcessing(true)
  }

  const sendToWorker = async ({ ids, failed }) => {
    if (failed || isStoppingAll) {
      setToast({ open: true, msg: uploadText.saveFailed, type: 'error' })
      return
    }
    const plan = planBatch(rows, ids)
    if (plan.blockedPhotos.length) {
      showBlockedPhotos(plan.blockedPhotos)
      return
    }
    const readyRows = plan.ready
    const pendingCount = plan.total - readyRows.length
    if (!readyRows.length) {
      if (plan.doubts.length) showDoubts()
      setToast({ open: true, msg: pendingText || uploadText.noDrafts, type: 'warning' })
      return
    }

    const incomingByAccount = new Map()
    for (const row of readyRows) {
      const accountId = Number(row.cuenta || 0)
      if (!accountId) continue
      const sizeMb = Number(row.pesoMB || 0)
      incomingByAccount.set(accountId, (incomingByAccount.get(accountId) || 0) + sizeMb)
    }

    // Suma lo asignado sobre cada cuenta física (main y backups) y avisa si alguna se pasa
    const incomingByResource = new Map()
    const freeByResource = new Map()
    for (const [accountId, incomingMb] of incomingByAccount.entries()) {
      const account = cuentas.find(c => Number(c.id) === Number(accountId))
      if (!account) continue
      for (const r of (account.resources || [])) {
        incomingByResource.set(r.id, (incomingByResource.get(r.id) || 0) + Number(incomingMb || 0))
        freeByResource.set(r.id, Math.max(0, Number(r.freeMB || 0)))
      }
    }
    const overflowAccounts = []
    for (const [accountId, incomingMb] of incomingByAccount.entries()) {
      const account = cuentas.find(c => Number(c.id) === Number(accountId))
      if (!account) continue
      const usableMb = Math.max(0, Number(account.usableFreeMB || 0))
      const sharedOver = (account.resources || []).some(r => (incomingByResource.get(r.id) || 0) > (freeByResource.get(r.id) || 0))
      if (Number(incomingMb || 0) > usableMb || sharedOver) {
        overflowAccounts.push(`${account.alias} (asignado ${(Number(incomingMb || 0) / 1024).toFixed(2)} GB, caben ${(usableMb / 1024).toFixed(2)} GB)`)
      }
    }
    if (overflowAccounts.length > 0) {
      setToast({
        open: true,
        msg: `Espacio insuficiente en: ${overflowAccounts.join(', ')}. Reasigna antes de confirmar.`,
        type: 'error'
      })
      return
    }

    setToast({ open: true, msg: qrText.checkingBatchUpload, type: 'info' })

    try {
      // 1. Guardar cambios (nombre, cuenta, categorias, tags)
      const readyRowsSorted = [...readyRows].sort((a, b) => {
        const accA = Number(a?.cuenta || 0)
        const accB = Number(b?.cuenta || 0)
        if (accA !== accB) return accA - accB
        return Number(a?.id || 0) - Number(b?.id || 0)
      })

      const payloadItems = readyRowsSorted.map(row => ({
        id: row.id,
        title: row.nombre,
        titleEn: row.nombreEn,
        description: row.description,
        descriptionEn: row.descriptionEn,
        targetAccount: row.cuenta,
        categories: row.categorias,
        tags: row.tags
      }))
      const saved = await http.postData('/batch-imports/items-bulk', { items: payloadItems })
      if (!saved.data?.success) {
        setToast({ open: true, msg: saved.data?.message || qrText.batchSaveFailed, type: 'error' })
        return
      }

      // 2. Validar la revisión de fotos del lote antes de pasarlo a la cola
      const itemIds = readyRowsSorted.map(r => r.id)
      const res = await http.postData('/batch-imports/confirm', { itemIds })
      const blockedQr = Array.isArray(res.data?.rejectedQrReview) ? res.data.rejectedQrReview : []
      if (blockedQr.length) {
        applyQrReviewChanges(blockedQr.map(item => {
          const prior = readyRows.find(row => row.id === Number(item.itemId))?.qrReview
          return { itemId: item.itemId, review: { ...prior, status: item.status, pending: item.pending } }
        }))
      }
      setRejectedQrReview(blockedQr)
      setQrBlockedDialogOpen(blockedQr.length > 0)
      if (blockedQr.length > 0) {
        setToast({ open: true, msg: qrText.batchUploadBlocked, type: 'warning' })
        await fetchQueueRef.current()
        return
      }

      if (res.data?.success) {
        const rejected = Array.isArray(res.data?.rejectedOverLimit) ? res.data.rejectedOverLimit.length : 0
        if (rejected > 0) {
          setToast({ open: true, msg: `Se bloquearon ${rejected} assets por límite 19GB. Revisa asignaciones.`, type: 'warning' })
        }
        const renamedCount = Array.isArray(res.data?.renamed) ? res.data.renamed.length : 0
        const renameMsg = renamedCount > 0 ? ` · renombrados por duplicado: ${renamedCount}` : ''
        const confirmedCount = Number(res.data?.confirmed || 0)
        const pendingMsg = pendingCount > 0
          ? ` · pendientes por completar: ${pendingCount}`
          : ''
        const confirmedMsg = confirmedCount > 0
          ? `¡${confirmedCount} assets enviados a la cola de subida!${renameMsg}${pendingMsg}`
          : 'No se enviaron assets: revisa límites y cuentas asignadas.'
        setToast({ open: true, msg: confirmedMsg, type: confirmedCount > 0 ? 'success' : 'warning' })
        if (confirmedCount > 0) {
          const confirmedIds = Array.isArray(res.data?.confirmedIds)
            ? res.data.confirmedIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
            : []
          // No reofrecer lo confirmado aunque un GET antiguo llegue tarde o falle la recarga.
          codexRevision.current++
          const queued = new Set(confirmedIds)
          setRows(current => current.map(row => queued.has(row.id) ? { ...row, estado: 'procesando' } : row))
          setWatchBatchRun({ active: true, trackedIds: confirmedIds, sawInFlight: false })
        }
        await fetchQueueRef.current()
      } else {
        setToast({ open: true, msg: res.data?.message || qrText.batchConfirmFailed, type: 'error' })
        await fetchQueueRef.current()
      }
    } catch (error) {
      console.error(error)
      setToast({ open: true, msg: error.response?.data?.message || qrText.batchConfirmFailed, type: 'error' })
      await fetchQueueRef.current()
    }
  }

  // Consumir después del render que incorpora las últimas cuentas, decisiones y fotos.
  useEffect(() => {
    if (!isProcessing || pendingWrites) return
    const request = gate.take()
    if (!request) return
    void sendToWorker(request).finally(() => {
      gate.finish()
      setIsProcessing(false)
    })
  })

  const handleStopAndResetToDraft = async () => {
    const hasResettable = rows.some((r) => String(r?.estado || '').toLowerCase() !== 'borrador')
    if (!hasResettable) {
      setToast({ open: true, msg: 'No hay items activos para reiniciar.', type: 'info' })
      return
    }

    if (!confirm('¿Detener todo y pasar la cola a borrador? Si MAIN ya se subió, backup quedará en error para identificar.')) return

    setIsStoppingAll(true)
    setWatchBatchRun({ active: false, trackedIds: [], sawInFlight: false })

    try {
      const res = await http.postData('/batch-imports/stop-and-draft', {})
      if (res?.data?.success) {
        setToast({ open: true, msg: res.data.message || 'Cola reiniciada a borrador.', type: 'success' })
        await fetchQueue({ forceBackendDraft: true })
      } else {
        setToast({ open: true, msg: res?.data?.message || 'No se pudo detener/reiniciar la cola.', type: 'error' })
      }
    } catch (e) {
      console.error(e)
      setToast({ open: true, msg: 'Error de red al detener/reiniciar la cola.', type: 'error' })
    } finally {
      setIsStoppingAll(false)
    }
  }

  const tableSummary = useMemo(() => {
    const total = rows.length
    const { total: retryable, ready: readyRows } = batchPlan
    const ready = readyRows.length
    const missing = Math.max(0, retryable - ready)
    const processing = rows.filter((r) => r.estado === 'procesando').length
    const active = rows.filter((r) => {
      const main = String(r?.mainStatus || '').toUpperCase()
      const backup = String(r?.backupStatus || '').toUpperCase()
      return main === 'EXTRACTING' || main === 'COMPRESSING' || main === 'UPLOADING' || backup === 'UPLOADING'
    }).length
    const completed = rows.filter((r) => r.estado === 'completado').length
    const error = rows.filter((r) => r.estado === 'error').length
    const readyPct = retryable > 0 ? Math.round((ready / retryable) * 100) : 0
    const readyGb = readyRows.reduce((acc, r) => acc + Number(r.pesoMB || 0), 0) / 1024

    const heavyCount = rows.filter((r) => {
      const minSizeMb = (Number(sizeFilterGb) || 0) * 1024
      return Number(r?.pesoMB || 0) >= minSizeMb
    }).length

    return {
      total,
      retryable,
      ready,
      missing,
      processing,
      active,
      completed,
      error,
      readyPct,
      readyGb,
      heavyCount,
    }
  }, [rows, batchPlan, sizeFilterGb])

  const distributionSelectionSummary = useMemo(() => {
    const selectedIds = Array.from(new Set(
      (Array.isArray(distributionAccountIds) ? distributionAccountIds : [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0)
    ))

    if (!selectedIds.length) return null

    const selectedSet = new Set(selectedIds)
    const candidateRows = rows.filter((row) => {
      const st = String(row?.estado || '').toLowerCase()
      return st === 'borrador' || st === 'error'
    })

    const totalAssets = candidateRows.length
    const totalMb = candidateRows.reduce((acc, row) => acc + Math.max(0, Number(row?.pesoMB || 0)), 0)

    const assignedRows = candidateRows.filter((row) => selectedSet.has(Number(row?.cuenta || 0)))
    const assignedAssets = assignedRows.length
    const assignedMb = assignedRows.reduce((acc, row) => acc + Math.max(0, Number(row?.pesoMB || 0)), 0)

    const pendingAssets = Math.max(0, totalAssets - assignedAssets)
    const pendingMb = Math.max(0, totalMb - assignedMb)
    const pct = totalAssets > 0 ? Math.round((assignedAssets / totalAssets) * 100) : 0

    return {
      selectedCount: selectedIds.length,
      totalAssets,
      assignedAssets,
      pendingAssets,
      totalGb: totalMb / 1024,
      assignedGb: assignedMb / 1024,
      pendingGb: pendingMb / 1024,
      pct,
    }
  }, [rows, distributionAccountIds])



  const codexButton = (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.25 }}>
      <Tooltip title={onlyDoubts ? 'Quitar filtro · Espacio conserva · F descarta · A/D navegan' : 'Mostrar solo los dudosos en la lista'}>
        <Button size="small" aria-pressed={onlyDoubts} variant={onlyDoubts ? 'contained' : 'outlined'} color="warning"
          sx={{ px: 0.75, minWidth: 0, height: 24, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', textTransform: 'none' }}
          onClick={e => {
            e.currentTarget.blur()
            setSummaryFilter('all')
            setQrFocus(null)
            nextDoubt.current = onlyDoubts ? similaritySelectedId || 0 : 0
            setOnlyPhotos(false)
            setOnlyDoubts(v => !v)
          }}>Dudosos {doubts}{onlyDoubts ? ' ×' : ''}</Button>
      </Tooltip>
      {(savingGroup || groupSelection.length > 0) && (
        <Tooltip title={uploadText.keepGroupHint}>
          <span data-qr-control="">
            <Button size="small" color="success" variant="outlined" disabled={!!savingGroup || !!pendingWrites || isProcessing}
              aria-live="polite" sx={{ px: 0.65, minWidth: 0, height: 24, fontSize: 11, fontWeight: 700, textTransform: 'none' }}
              onClick={e => { e.currentTarget.blur(); void saveGroup(groupSelection, 'keep') }}>
              {savingGroup ? savingGroup.done + ' / ' + savingGroup.total : uploadText.keepGroup.replace('{count}', groupSelection.length)}
            </Button>
          </span>
        </Tooltip>
      )}
      {(batchPlan.total > 0 || onlyPhotos) && (
        <Tooltip title={photoCount ? uploadText.photosHint : uploadText.photosDone}>
          <Button size="small" aria-pressed={onlyPhotos} variant={onlyPhotos ? 'contained' : 'outlined'} color={photoCount ? 'warning' : 'success'}
            sx={{ px: 0.5, minWidth: 0, height: 24, fontSize: 11, fontWeight: 700, textTransform: 'none', whiteSpace: 'nowrap' }}
            onClick={e => {
              e.currentTarget.blur()
              if (!photoCount && !onlyPhotos) return
              setSummaryFilter('all')
              setQrFocus(null)
              nextDoubt.current = 0
              setOnlyDoubts(false)
              setOnlyPhotos(v => !v)
            }}>Fotos {photoCount || '✓'}{onlyPhotos ? ' ×' : ''}</Button>
        </Tooltip>
      )}
      {undoDecision && <Tooltip title={undoDecision.group ? uploadText.undoGroup.replace('{count}', undoDecision.group.length) : 'Deshacer última decisión (Ctrl+Z)'}>
        <IconButton aria-label="Deshacer" sx={{ width: 22, height: 22, color: '#a5d8ff', fontSize: 17 }}
          onClick={() => decideDoubt(null, 'review', true)}>↶</IconButton>
      </Tooltip>}
    </Box>
  )
  const content = (
    <Box
      sx={{
        pb: reviewMode ? 1 : 10,
        pr: searchSidebarSide === 'right' && searchSidebarOpen ? `${RIGHT_SIDEBAR_WIDTH}px` : 0,
        pl: reviewMode && searchSidebarSide === 'left' && searchSidebarOpen ? `${RIGHT_SIDEBAR_WIDTH}px` : 0,
        transition: 'padding 180ms ease'
      }}
    >
      <div inert={isProcessing} style={{ display: 'contents' }}>
      {!reviewMode && <Box sx={{ mb: 1 }}>{codexButton}
        <Button size="small" sx={{ textTransform: 'none' }} onClick={() => { setUndoDecision(null); setCodexOpen(true) }}>Papelera ({codexTrash.length + codexHistory.length})</Button>
      </Box>}
      {codexOpen && <CodexReview trash={codexTrash} history={codexHistory} url={makeUploadsUrl}
        onSave={saveCodex} onClose={() => { setCodexOpen(false); void fetchQueue() }} />}
      {/* Floating Exit Button for reviewMode */}
      {reviewMode && (
        <Tooltip title="Salir de Modo Revisión">
          <IconButton
            onClick={() => setReviewMode(false)}
            sx={{
              position: 'fixed',
              top: 16,
              right: 16,
              zIndex: 1400,
              bgcolor: 'rgba(239, 68, 68, 0.85)',
              color: '#fff',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              '&:hover': { bgcolor: 'rgba(220, 38, 38, 0.95)' },
            }}
          >
            <FullscreenExitIcon />
          </IconButton>
        </Tooltip>
      )}

      {/* ═══════════ PINCEL FLOTANTE ═══════════ */}
      <BrushPanel
        categoriesCatalog={categoriesCatalog}
        tagsCatalog={tagsCatalog}
        brushCategories={brushCategories}
        brushTags={brushTags}
        onBrushCategoriesChange={setBrushCategories}
        onBrushTagsChange={setBrushTags}
        brushedCount={brushedCount}
        reviewMode={reviewMode}
        rightOffset={searchSidebarSide === 'right' && searchSidebarOpen ? RIGHT_SIDEBAR_WIDTH : 0}
      />

      {/* ═══════════ PANEL DE CONTROL SUPERIOR ═══════════ */}
      {!reviewMode && (
        <BatchControlPanel
          scpPickerRef={scpPickerRef}
          scpDropActive={scpDropActive}
          scpIndexedFile={scpIndexedFile}
          formatBytes={formatBytes}
          handleScpPick={handleScpPick}
          handleScpDrop={handleScpDrop}
          setScpDropActive={setScpDropActive}
          isScanning={isScanning}
          isApplyingAiMetadata={isApplyingAiMetadata}
          isRetryingAi={isRetryingAi}
          isProcessing={isProcessing}
          isDistributing={isDistributing}
          uploadText={uploadText}
          isStoppingAll={isStoppingAll}
          aiRetryCandidateIds={aiRetryCandidateIds}
          handleScanLocal={handleScanLocal}
          handleApplyAiMetadata={handleApplyAiMetadata}
          handleRetryFailedAi={handleRetryFailedAi}
          handleAutoDistribute={handleAutoDistribute}
          handleClearAccounts={handleClearAccounts}
          distributionAccountIdsRef={distributionAccountIdsRef}
          distributionAccountIds={distributionAccountIds}
          handleDistributionAccountsChange={handleDistributionAccountsChange}
          handleDistributionSelectorClose={handleDistributionSelectorClose}
          handleDistributionSelectorOpen={handleDistributionSelectorOpen}
          accountSelectionMeta={accountSelectionMeta}
          minPendingAssetMb={minPendingAssetMb}
          cuentas={cuentas}
          activeUploadingRow={activeUploadingRow}
          handleRotateProxyGlobal={handleRotateProxyGlobal}
          rows={rows}
          handleStopAndResetToDraft={handleStopAndResetToDraft}
          reviewMode={reviewMode}
          setReviewMode={setReviewMode}
          useTelegramSource={useTelegramSource}
          setUseTelegramSource={setUseTelegramSource}
          semanticSort={semanticSort}
          setSemanticSort={setSemanticSort}
          http={http}
          setToast={setToast}
          setRows={setRows}
          fetchQueue={fetchQueue}
          compactActionBtnSx={compactActionBtnSx}
          batchPhotoRescan={batchPhotoRescan}
        />
      )}

      {/* ═══════════ BARRAS DE PROGRESO (IA, Escaneo, Main/Backup) ═══════════ */}
      {!reviewMode && (
        <BatchProgressBars
          isApplyingAiMetadata={isApplyingAiMetadata}
          isRetryingAi={isRetryingAi}
          aiMetadataStatus={aiMetadataStatus}
          precalcStatus={precalcStatus}
          onStopPrecalculate={handleStopPrecalculate}
          isScanning={isScanning}
          scanStatusUi={scanStatusUi}
          mainProgressStats={mainProgressStats}
          backupProgressStats={backupProgressStats}
          distributionSelectionSummary={distributionSelectionSummary}
        />
      )}

      {/* ═══════════ BARRAS DE ALMACENAMIENTO POR CUENTA ═══════════ */}
      {!reviewMode && <BatchStorageBars rows={rows} cuentas={cuentas} />}

      {/* ═══════════ RESUMEN DE TABLA ═══════════ */}
      {!reviewMode && (
        <BatchSummaryBar
          tableSummary={tableSummary}
          summaryFilter={summaryFilter}
          onSummaryFilterChange={handleSummaryFilterChange}
          reviewMode={reviewMode}
          setReviewMode={setReviewMode}
          sizeFilterGb={sizeFilterGb}
          setSizeFilterGb={setSizeFilterGb}
        />
      )}

      {!reviewMode && (
        <Box ref={summaryRef} aria-live="polite">
          {(pendingText || onlyDoubts || onlyPhotos) && (
            <Alert severity={doubts || blockedText ? 'warning' : 'info'} sx={{ mb: 1.5, py: 0, alignItems: 'center' }}
              action={onlyDoubts || onlyPhotos
                ? <Button color="inherit" size="small" onClick={() => handleSummaryFilterChange('all')}>{uploadText.back}</Button>
                : doubts > 0
                  ? <Button color="inherit" size="small" onClick={showDoubts}>{uploadText.review}</Button>
                  : null}>
              <strong>{pendingText}</strong>
              {doubts > 0 && <Typography variant="body2">{uploadText.reviewHint}</Typography>}
            </Alert>
          )}
        </Box>
      )}

      {/* ═══════════ TABLA DE DATOS VIRTUALIZADA ═══════════ */}
      {rejectedQrReview.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => setQrBlockedDialogOpen(true)}>Ver modelos</Button>}>
          {qrText.batchUploadBlocked} {qrText.batchModelsBlocked.replace('{count}', rejectedQrReview.length)}
        </Alert>
      )}
      <BatchDataTable
        reviewScrollRef={reviewScrollRef}
        reviewMode={reviewMode}
        virtualizer={virtualizer}
        virtualItems={virtualItems}
        visibleEntries={visibleEntries}
        onlyDoubts={onlyDoubts}
        onlyPhotos={onlyPhotos}
        visibleColumnCount={visibleColumnCount}
        categoriesCatalog={categoriesCatalog}
        tagsCatalog={tagsCatalog}
        cuentas={cuentas}
        distributionAccountIds={distributionAccountIds}
        similaritySelectedId={similaritySelectedId}
        qrFocusedId={qrFocus?.id}
        qrText={qrText}
        handleNombreChange={handleNombreChange}
        handleNombreEnChange={handleNombreEnChange}
        handleDescriptionChange={handleDescriptionChange}
        handleDescriptionEnChange={handleDescriptionEnChange}
        handleCategoriasChange={handleCategoriasChange}
        handleTagsChange={handleTagsChange}
        handleCuentaChange={handleCuentaChange}
        handleSaveRow={handleSaveRow}
        handleQuickAdultos={handleQuickAdultos}
        brushCatKeys={brushCatKeys}
        brushTagKeys={brushTagKeys}
        applyBrushToRow={applyBrushToRow}
        handleGenerateSingleDescription={handleGenerateSingleDescription}
        openCreateModal={openCreateModal}
        handleOpenPerfilModal={handleOpenPerfilModal}
        setPreviewImage={setPreviewImage}
        handleSetPrimaryImage={handleSetPrimaryImage}
        handleDeleteImage={handleDeleteImage}
        handleOpenSimilar={handleOpenSimilar}
        handleOpenQrReview={setQrReviewRow}
        handleRemoverFila={handleRemoverFila}
        onReviewCodex={decideDoubt}
      />

      </div>
      {/* ═══════════ PIE: TOTAL GB + BOTÓN SUBIR ═══════════ */}
      {!reviewMode && (
        <BatchFooter
          rows={rows}
          isProcessing={isProcessing}
          isStoppingAll={isStoppingAll || isRequestingPhotoRescan}
          plan={batchPlan}
          waiting={pendingWrites > 0}
          preparing={isApprovingPendingBatch || isDistributing}
          filtered={onlyDoubts || onlyPhotos}
          pendingText={pendingText}
          text={uploadText}
          onShowAll={() => handleSummaryFilterChange('all')}
          onShowDoubts={showDoubts}
          onShowPhotos={() => showBlockedPhotos(batchPlan.blockedPhotos)}
          onShowMissing={() => {
            setSummaryFilter('pending')
            summaryRef.current?.scrollIntoView({ block: 'center' })
          }}
          handleProcessBatch={handleProcessBatch}
        />
      )}

      {/* ═══════════ MODALES ═══════════ */}
      {rejectedQrReview.length > 0 && (
        <Dialog open={qrBlockedDialogOpen} onClose={() => setQrBlockedDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>{qrText.blockedTitle}</DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{qrText.batchUploadBlocked}</Typography>
            {rejectedQrReview.map((item) => {
              const row = rows.find((entry) => Number(entry.id) === Number(item.itemId))
              const status = item.status === 'error' ? qrText.error
                : item.status === 'review' ? `${item.pending} ${qrText.review.toLowerCase()}` : qrText.analyzing
              return (
                <Box key={item.itemId} sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                  <Typography sx={{ flex: 1 }}>{row?.nombre || `#${item.itemId}`} · {status}</Typography>
                  {row && (
                    <Button disabled={isApprovingPendingBatch} onClick={() => {
                      setQrBlockedDialogOpen(false)
                      setQrBlockedReviewId(row.id)
                      setQrReviewRow(row)
                    }}>
                      Revisar
                    </Button>
                  )}
                </Box>
              )
            })}
          </DialogContent>
          <DialogActions sx={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Button onClick={() => setQrBlockedDialogOpen(false)}>{qrText.quickClose}</Button>
            {batchApprovePendingButton}
          </DialogActions>
        </Dialog>
      )}
      {qrReviewRow && (
        <QrReviewDialog
          key={qrReviewRow.id}
          row={qrReviewRow}
          http={http}
          makeUploadsUrl={makeUploadsUrl}
          pendingOnly={qrBlockedReviewId === qrReviewRow.id}
          onClose={() => {
            setQrReviewRow(null)
            if (qrBlockedReviewId === qrReviewRow.id) {
              setQrBlockedReviewId(null)
              setQrBlockedDialogOpen(rejectedQrReview.length > 0)
            }
          }}
          onReviewChange={handleQrReviewChange}
          onExcludeImage={excludeGalleryImage}
          pendingHandles={pendingQrHandles}
          onApproveHandle={approveRepeatedQrHandle}
          remainingModels={qrBlockedReviewId === qrReviewRow.id ? rejectedQrReview.length : null}
          text={qrText}
        />
      )}
      <MetaCreateDialog
        open={createModalOpen}
        type={createModalType}
        onClose={() => setCreateModalOpen(false)}
        onCreated={handleMetaCreated}
      />

      <ProfilesModal
        open={profilesModalOpen}
        onClose={() => { setProfilesModalOpen(false); setSelectedRowIdPerfil(null); }}
        selectedRow={selectedRowIdPerfil !== null ? rows.find(r => Number(r.id) === Number(selectedRowIdPerfil)) : null}
        onApply={handleApplyProfileToRow}
      />

      {/* ═══════════ DIALOG SCP ═══════════ */}
      <ScpUploadDialog
        open={scpModalOpen}
        onClose={() => setScpModalOpen(false)}
        scpIndexedFile={scpIndexedFile}
        scpCommandData={scpCommandData}
        scpCommandError={scpCommandError}
        scpCommandLoading={scpCommandLoading}
        scpUploadProbe={scpUploadProbe}
        fetchBatchScpCommand={fetchBatchScpCommand}
        formatBytes={formatBytes}
      />

      {/* ═══════════ PREVIEW DE IMAGEN ═══════════ */}
      <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="lg" PaperProps={{ sx: { background: 'transparent', boxShadow: 'none' } }}>
        {previewImage && (
          <Box onClick={() => setPreviewImage(null)} sx={{ cursor: 'zoom-out', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
            <img src={previewImage} alt="Preview" style={{ maxWidth: '100%', maxHeight: '90vh', objectFit: 'contain', borderRadius: '8px' }} />
          </Box>
        )}
      </Dialog>

      {/* ═══════════ SIDEBAR DE SIMILARES ═══════════ */}
      <SimilaritySidebar
        searchSidebarOpen={searchSidebarOpen}
        setSearchSidebarOpen={setSearchSidebarOpen}
        searchSidebarSide={searchSidebarSide}
        toggleSearchSidebarSide={toggleSearchSidebarSide}
        similaritySelectedId={similaritySelectedId}
        setSimilaritySelectedId={setSimilaritySelectedId}
        similarityMap={similarityMap}
        rows={rows}
        startSimilarityCheck={startSimilarityCheck}
        makeUploadsUrl={makeUploadsUrl}
        setPreviewImage={setPreviewImage}
        onDeleteAsset={handleDeleteFromSimilar}
        deletingAssetIds={deletingAssetIds}
        onDeleteImageFromSimilar={handleDeleteImageFromSimilar}
        precalcStatus={precalcStatus}
        onStartPrecalculate={handleStartPrecalculate}
        onStopPrecalculate={handleStopPrecalculate}
        qrNavigation={reviewMode && (
          <QrReviewNavigation groups={qrGroups} text={qrText} onJump={jumpToQrGroup} batchPhotoRescan={batchPhotoRescan} filter={codexButton} />
        )}
      />

      {/* ═══════════ DELETE SIDEBAR ALERTS ═══════════ */}
      {deleteAlerts.length > 0 && (
        <Box sx={{
          position: 'fixed',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.75,
          maxWidth: 480,
          width: '90vw',
        }}>
          {deleteAlerts.map((alert) => {
            const isDeleting = alert.status === 'deleting'
            const isSuccess = alert.status === 'success'
            const isPartial = alert.status === 'partial'
            const isError = alert.status === 'error'

            const bgColor = isDeleting
              ? 'rgba(59, 130, 246, 0.95)'
              : isSuccess
                ? 'rgba(34, 197, 94, 0.95)'
                : isPartial
                  ? 'rgba(245, 158, 11, 0.95)'
                  : 'rgba(239, 68, 68, 0.95)'

            const queueText = isDeleting && deleteQueueRef.current.length > 1
              ? ` (${deleteQueueRef.current.length} en cola)`
              : ''

            const message = isDeleting
              ? `Eliminando "${alert.label}"...${queueText}`
              : isSuccess
                ? `Eliminado "${alert.label}" ✓`
                : isPartial
                  ? `Eliminado "${alert.label}" (solo BD)`
                  : `Error eliminando "${alert.label}"`

            return (
              <Box
                key={alert.id}
                sx={{
                  px: 2,
                  py: 1,
                  borderRadius: 2,
                  background: bgColor,
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
                  backdropFilter: 'blur(8px)',
                  animation: isDeleting ? 'none' : 'fadeIn 0.3s ease',
                }}
              >
                {isDeleting && (
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      border: '2px solid rgba(255,255,255,0.3)',
                      borderTopColor: '#fff',
                      borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                      flexShrink: 0,
                      '@keyframes spin': {
                        from: { transform: 'rotate(0deg)' },
                        to: { transform: 'rotate(360deg)' },
                      },
                    }}
                  />
                )}
                <Box sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {message}
                </Box>
              </Box>
            )
          })}
        </Box>
      )}

      {/* ═══════════ TOAST NOTIFICATIONS ═══════════ */}
      <Snackbar
        open={toast.open}
        autoHideDuration={6000}
        onClose={() => setToast({ ...toast, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{ mt: 1.5 }}
      >
        <Alert severity={toast.type} variant="filled" sx={{ width: '100%', borderRadius: 2, fontWeight: 'bold' }}>
          {toast.msg}
        </Alert>
      </Snackbar>
    </Box>
  );

  if (reviewMode) {
    return (
      <Dialog
        open={reviewMode}
        onClose={() => setReviewMode(false)}
        fullScreen
        disableScrollLock={true}
        PaperProps={{
          sx: {
            bgcolor: '#090d16',
            backgroundImage: 'none',
            p: 1,
          },
        }}
      >
        {content}
      </Dialog>
    );
  }

  return content;
}
