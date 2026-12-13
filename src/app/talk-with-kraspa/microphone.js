function encodeWav(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (offset, text) => [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)))
  write(0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  write(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 16000, true)
  view.setUint32(28, 32000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((sample, index) => view.setInt16(44 + index * 2, sample, true))
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  }
  return btoa(binary)
}

export async function openCaptionMicrophone({ onClip, onSpeech, onLevel, onEnded, signal }) {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext || !window.AudioWorkletNode) {
    throw new Error('MIC_UNSUPPORTED')
  }

  const context = new AudioContext()
  let input
  let processor
  let closed = false
  function close() {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', close)
    input?.getTracks().forEach((track) => track.stop())
    processor?.disconnect()
    processor?.port.close()
    void context.close().catch(() => {})
  }

  signal.addEventListener('abort', close, { once: true })
  try {
    await context.resume()
    signal.throwIfAborted()
    input = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
    if (signal.aborted) input.getTracks().forEach((track) => track.stop())
    signal.throwIfAborted()
    await context.audioWorklet.addModule('/talk-caption-processor.js')
    signal.throwIfAborted()

    processor = new AudioWorkletNode(context, 'talk-caption-processor', { channelCount: 1, outputChannelCount: [1] })
    processor.port.onmessage = ({ data }) => {
      if (data?.samples instanceof Int16Array && data.samples.length) {
        onClip({ audio: encodeWav(data.samples), continuation: data.continuation === true })
      } else if (data instanceof Int16Array && data.length) {
        onClip({ audio: encodeWav(data), continuation: false })
      } else if (typeof data?.speaking === 'boolean') onSpeech(data.speaking)
      else if (typeof data?.level === 'number') onLevel(data.level)
    }
    processor.onprocessorerror = onEnded
    input.getAudioTracks().forEach((track) => track.addEventListener('ended', onEnded, { once: true }))
    const source = context.createMediaStreamSource(input)
    // El procesador entrega silencio a la salida y usa el micrófono solo para subtítulos.
    source.connect(processor).connect(context.destination)

    return function setMuted(muted) {
      input.getAudioTracks().forEach((track) => { track.enabled = !muted })
      processor.port.postMessage({ muted })
    }
  } catch (error) {
    close()
    throw error
  }
}
