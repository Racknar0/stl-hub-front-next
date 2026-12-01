import { buildNoindexMetadata } from '../../noindexRouteMetadata'
import SupportConversations from './SupportConversations'

export const metadata = buildNoindexMetadata('/dashboard/conversaciones', 'Conversaciones de Lía | STL Gratis')

export default function ConversationsPage() {
  return <SupportConversations />
}
