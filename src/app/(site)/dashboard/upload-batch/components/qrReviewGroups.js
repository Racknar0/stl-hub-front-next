function distanceToQr(text, qr) {
  const right = Math.min(text.left + text.width, qr.left + qr.width)
  const bottom = Math.min(text.top + text.height, qr.top + qr.height)
  const horizontalOverlap = right - Math.max(text.left, qr.left)
  const verticalOverlap = bottom - Math.max(text.top, qr.top)
  const size = Math.max(qr.width, qr.height)
  if (Math.max(text.width, text.height) > size * 2) return Infinity
  if (horizontalOverlap < Math.min(text.width, qr.width) * 0.5 &&
      verticalOverlap < Math.min(text.height, qr.height) * 0.5) return Infinity
  const gap = Math.max(0, -horizontalOverlap, -verticalOverlap)
  if (gap > size * 0.4) return Infinity
  return Math.hypot(
    text.left + text.width / 2 - qr.left - qr.width / 2,
    text.top + text.height / 2 - qr.top - qr.height / 2,
  )
}

function enclosingBox(a, b) {
  const left = Math.min(a.left, b.left)
  const top = Math.min(a.top, b.top)
  return {
    left, top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  }
}

export function normalizeQrHandle(text) {
  const match = typeof text === 'string' && text.trim().match(/^@\s*([a-z0-9_]{4,32})$/i)
  return match ? '@' + match[1].toLowerCase() : null
}

export function groupPhotoFindings(findings) {
  const zones = findings.map((finding) => ({ ...finding, members: [finding] }))
  const qrZones = zones.filter(({ kind, decision }) => kind !== 'text' && decision !== 'discard')
  const joined = new Set()

  for (const zone of zones) {
    if (zone.kind !== 'text' || zone.decision === 'discard') continue
    let nearest = null
    let nearestDistance = Infinity
    for (const qr of qrZones) {
      const distance = distanceToQr(zone.box, qr.members[0].box)
      if (distance < nearestDistance) {
        nearest = qr
        nearestDistance = distance
      }
    }
    if (!nearest) continue
    nearest.members.push(zone.members[0])
    nearest.box = enclosingBox(nearest.box, zone.box)
    if (zone.decision == null) nearest.decision = null
    joined.add(zone.id)
  }

  return zones.filter((zone) => !joined.has(zone.id))
}
