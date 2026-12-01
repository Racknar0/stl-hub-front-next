import { buildNoindexMetadata } from '../../../noindexRouteMetadata'
import SupportCaseWorkspace from '@/components/common/SupportCases/SupportCaseWorkspace'

export const metadata = buildNoindexMetadata('/dashboard/conversaciones/reportes', 'Reportes de soporte | STL Gratis')

export default function SupportReportsPage() {
  return <SupportCaseWorkspace admin />
}
