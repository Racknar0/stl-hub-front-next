import { buildNoindexMetadata } from '../(site)/noindexRouteMetadata'
import TalkRoom from './TalkRoom'

export const metadata = buildNoindexMetadata('/talk-with-kraspa', 'Talk with Kraspa')

export default function TalkWithKraspaPage() {
  return <TalkRoom />
}
