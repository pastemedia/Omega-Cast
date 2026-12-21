// Stereo-linked peak detector. Hold across zero crossings, then release smoothly.
class StudioGate extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {
        name: 'threshold',
        defaultValue: -90,
        minValue: -90,
        maxValue: 0,
        automationRate: 'k-rate',
      },
    ]
  }
  constructor() {
    super()
    this.level = 1
    this.hold = 0
    this.attack = 1 - Math.exp(-1 / (sampleRate * 0.002))
    this.release = 1 - Math.exp(-1 / (sampleRate * 0.08))
  }
  process([input], [output], params) {
    const db = params.threshold[0],
      threshold = 10 ** (db / 20)
    for (let n = 0; n < output[0].length; n++) {
      let peak = 0
      for (let ch = 0; ch < input.length; ch++)
        peak = Math.max(peak, Math.abs(input[ch][n]))
      if (db <= -90 || peak >= threshold) this.hold = sampleRate * 0.08
      const open = this.hold > 0
      if (open) this.hold--
      this.level +=
        ((open ? 1 : 0) - this.level) * (open ? this.attack : this.release)
      for (let ch = 0; ch < output.length; ch++)
        output[ch][n] = (input[ch]?.[n] ?? 0) * this.level
    }
    return true
  }
}
registerProcessor('studio-gate', StudioGate)
