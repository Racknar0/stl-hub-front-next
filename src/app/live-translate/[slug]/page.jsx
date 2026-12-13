import { buildNoindexMetadata } from '../../(site)/noindexRouteMetadata'
import TalkRoom from '../../talk-with-kraspa/TalkRoom'

export async function generateMetadata({ params }) {
  const { slug } = await params
  return buildNoindexMetadata(`/live-translate/${encodeURIComponent(slug)}`, 'Live Translate')
}

export default async function LiveTranslateRoomPage({ params }) {
  const { slug } = await params
  return <TalkRoom key={slug} slug={slug} />
}
