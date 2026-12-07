'use client'

import { useEffect, useState } from 'react'
import HttpService from '@/services/HttpService'
import useStore from '@/store/useStore'
import { usePromo } from '@/hooks/usePromo'

const http = new HttpService()

export default function usePremiumDownloadLock(isPremium) {
  const token = useStore((state) => state.token)
  const roleId = useStore((state) => state.roleId)
  const promo = usePromo()
  const [access, setAccess] = useState(null)
  const requiresPlan = isPremium && !promo.loading && !promo.active && roleId !== 2

  useEffect(() => {
    if (!requiresPlan || !token) return
    let cancelled = false
    http.getData('/me/profile').then(({ data }) => {
      if (!cancelled) setAccess({ token, hasPlan: data.subscription?.status === 'ACTIVE' })
    }).catch(() => {
      if (!cancelled) setAccess(null)
    })
    return () => { cancelled = true }
  }, [requiresPlan, token])

  return requiresPlan && (!token || (access?.token === token && !access.hasPlan))
}
