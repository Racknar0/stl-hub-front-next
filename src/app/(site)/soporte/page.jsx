import { buildNoindexMetadata } from '../noindexRouteMetadata'
import SupportCaseWorkspace from '@/components/common/SupportCases/SupportCaseWorkspace'

export const metadata = buildNoindexMetadata('/soporte', 'Mis casos de soporte | STL Gratis')

const categories = new Set(['download', 'broken_link', 'account', 'payment', 'other'])
const positiveId = (value) => typeof value === 'string' && /^[1-9][0-9]{0,9}$/.test(value)
  && Number(value) <= 2147483647 ? Number(value) : undefined

export default async function SupportPage({ searchParams }) {
  const params = await searchParams
  const category = categories.has(params?.category) ? params.category : undefined
  const assetSlug = typeof params?.assetSlug === 'string' && /^[\p{L}\p{N}_-]{1,191}$/u.test(params.assetSlug)
    ? params.assetSlug : undefined
  return <SupportCaseWorkspace
    key={JSON.stringify([category, params?.case, params?.assetId, assetSlug])}
    initialCategory={category}
    initialId={positiveId(params?.case)}
    assetId={positiveId(params?.assetId)}
    assetSlug={assetSlug}
  />
}
