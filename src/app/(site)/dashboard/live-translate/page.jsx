import { buildNoindexMetadata } from '../../noindexRouteMetadata'
import LiveTranslateSettings from './LiveTranslateSettings'

export const metadata = buildNoindexMetadata('/dashboard/live-translate', 'Live Translate | STL Gratis')

export default function LiveTranslateDashboardPage() {
  return <LiveTranslateSettings />
}
