// Each frame covers 20ms. Keep a short pre-roll so a soft first syllable survives.
export class TurnDetector {
  constructor() {
    this.floor = 0.002
    this.reset()
  }
  reset() {
    this.frames = []
    this.hot = 0
    this.silence = 0
    this.talking = false
    this.voiced = 0
  }
  feed(frame, echo = false) {
    let energy = 0
    for (const v of frame) energy += v * v
    const rms = Math.sqrt(energy / frame.length)
    const speech = rms > Math.max(echo && !this.talking ? 0.052 : 0.009, this.floor * 3)
    if (!speech && !this.talking) this.floor = Math.min(0.018, 0.965 * this.floor + 0.035 * rms)
    this.frames.push(frame)
    if (!this.talking) {
      if (this.frames.length > 16) this.frames.shift()
      this.hot = speech ? this.hot + 1 : Math.max(0, this.hot - 2)
      if (this.hot >= (echo ? 10 : 5)) {
        this.talking = true
        this.voiced = this.hot
        return 'start'
      }
      return
    }
    if (speech) this.voiced++
    this.silence = speech ? 0 : this.silence + 1
    if (this.silence >= 40 || this.frames.length >= 1200) {
      const out = this.voiced >= 12 ? this.frames.slice(0, this.silence >= 40 ? -25 : undefined) : []
      this.reset()
      return out
    }
  }
}
export function waveBuffer(n, rate) {
  const buffer = new ArrayBuffer(44 + 2 * n)
  const data = new DataView(buffer)
  function tag(i, s) {
    for (const ch of s) data.setUint8(i++, ch.charCodeAt(0))
  }
  tag(0, 'RIFF')
  data.setUint32(4, 36 + 2 * n, true)
  tag(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 1, true)
  data.setUint32(24, rate, true)
  data.setUint32(28, rate * 2, true)
  data.setUint16(32, 2, true)
  data.setUint16(34, 16, true)
  tag(36, 'data')
  data.setUint32(40, n * 2, true)
  return buffer
}
export function toWave(frames, rate) {
  const n = frames.reduce((n, f) => n + f.length, 0)
  const buffer = waveBuffer(n, rate)
  const data = new DataView(buffer)
  let i = 44
  for (const f of frames)
    for (const v of f) {
      data.setInt16(i, 32767 * Math.max(-1, Math.min(1, v)), true)
      i += 2
    }
  return new Blob([buffer], { type: 'audio/wav' })
}
