// Batch mono samples in 20 ms windows, off the main thread.
class InputFrames extends AudioWorkletProcessor {
  constructor() {
    super()
    this.size = Math.round(sampleRate * 0.02)
    this.frame = new Float32Array(this.size)
    this.pos = 0
  }
  process(inputs) {
    const samples = inputs[0]?.[0]
    if (samples)
      for (const value of samples) {
        this.frame[this.pos++] = value
        if (this.pos === this.size) {
          this.port.postMessage(this.frame, [this.frame.buffer])
          this.frame = new Float32Array(this.size)
          this.pos = 0
        }
      }
    return true
  }
}
registerProcessor('proddown-input', InputFrames)
