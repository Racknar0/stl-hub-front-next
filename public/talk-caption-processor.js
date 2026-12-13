/* global AudioWorkletProcessor, sampleRate, registerProcessor */

const sampleRateHz = 16000
const frameSize = 320
const leadFrames = 9
const detectionFrames = 3
const levelInterval = 4
const minimumSpeechFrames = 9
const minimumAudioFrames = 5
const pauseFrames = 63
const longPhraseFrames = 900
const longPhrasePauseFrames = 18
const maximumFrames = 1200

class TalkCaptionProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.frame = new Int16Array(frameSize)
    this.frameOffset = 0
    this.sum = 0
    this.count = 0
    this.phase = 0
    this.energy = 0
    this.lead = []
    this.noise = 0.002
    this.phrase = []
    this.speech = 0
    this.speaking = false
    this.levelFrames = 0
    this.silence = 0
    this.continuation = false
    this.muted = false
    this.port.onmessage = ({ data }) => {
      this.muted = Boolean(data?.muted)
      if (!this.muted) return
      this.finish()
      this.lead = []
      this.frameOffset = 0
      this.energy = 0
      this.phase = 0
      this.sum = 0
      this.count = 0
    }
  }

  reportSpeech(speaking) {
    if (this.speaking === speaking) return
    this.speaking = speaking
    this.levelFrames = 0
    this.port.postMessage({ speaking })
  }

  finish(keepListening = false) {
    const hasSpeech = this.speech >= (this.continuation ? detectionFrames : minimumSpeechFrames)
    if (hasSpeech) {
      const frames = this.phrase.slice(0, this.phrase.length - Math.max(0, this.silence - 7))
      const samples = new Int16Array(Math.max(frames.length, minimumAudioFrames) * frameSize)
      frames.forEach((frame, index) => samples.set(frame, index * frameSize))
      this.port.postMessage({ samples, continuation: this.continuation }, [samples.buffer])
    }
    this.continuation = keepListening && (hasSpeech || this.continuation)
    if (!this.continuation) {
      this.reportSpeech(false)
      this.silence = 0
    }
    this.phrase = []
    this.speech = 0
  }

  acceptFrame() {
    const level = Math.sqrt(this.energy / frameSize)
    const voiced = level > Math.max(0.007, this.noise * 3.3)
    if (voiced && this.phrase.length === 0) {
      this.phrase = this.lead
      this.lead = []
    }
    if (voiced || this.phrase.length) {
      this.phrase.push(this.frame)
      if (voiced) {
        this.speech += 1
        this.silence = 0
        if (this.speech === detectionFrames) this.reportSpeech(true)
        if (this.speaking && ++this.levelFrames >= levelInterval) {
          this.levelFrames = 0
          this.port.postMessage({ level: Math.min(1, level * 12) })
        }
      } else {
        this.silence += 1
      }
      const longPhrasePause = this.phrase.length >= longPhraseFrames && this.silence >= longPhrasePauseFrames
      if (this.silence >= pauseFrames) this.finish()
      else if (longPhrasePause || this.phrase.length >= maximumFrames) this.finish(true)
    } else {
      if (this.continuation && ++this.silence >= pauseFrames) this.finish()
      this.noise = this.noise * 0.97 + level * 0.03
      this.lead.push(this.frame)
      if (this.lead.length > leadFrames) this.lead.shift()
    }
    this.frame = new Int16Array(frameSize)
    this.frameOffset = 0
    this.energy = 0
  }

  process(inputs) {
    if (this.muted) return true
    const channel = inputs[0]?.[0]
    if (!channel) return true
    for (const value of channel) {
      this.sum += value
      this.count += 1
      this.phase += sampleRateHz
      if (this.phase < sampleRate) continue
      const sample = this.sum / this.count
      this.energy += sample * sample
      this.frame[this.frameOffset++] = Math.max(-1, Math.min(1, sample)) * 32767
      this.phase -= sampleRate
      this.sum = 0
      this.count = 0
      if (this.frameOffset === frameSize) this.acceptFrame()
    }
    return true
  }
}

registerProcessor('talk-caption-processor', TalkCaptionProcessor)
