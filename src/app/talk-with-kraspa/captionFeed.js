export function mergeCaptions(previous, incoming) {
  const captions = new Map()
  for (const caption of [...previous, ...incoming]) captions.set(caption.id, caption)
  return [...captions.values()].sort((left, right) => left.id - right.id)
}
