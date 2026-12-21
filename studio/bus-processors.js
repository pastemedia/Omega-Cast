// Stereo media only. The second input controls gain and is never mixed in.
class SpeechDuck extends AudioWorkletProcessor {
  constructor() {
    super()
    this.gain = 1
    this.left = 0
    this.port.onmessage = ({ data: d }) => {
      this.threshold = 10 ** (d.threshold / 20)
      this.floor = 10 ** (-d.depth / 20)
      this.attack = 1 - Math.exp(-1000 / (sampleRate * d.attack))
      this.release = 1 - Math.exp(-1000 / (sampleRate * d.release))
      this.hold = Math.round((d.hold * sampleRate) / 1000)
      this.enabled = d.enabled
      if (!this.enabled) this.left = 0
    }
  }
  process([media, key], [out]) {
    // Preserve the release tail when bypassing an active sidechain.
    if (!this.enabled && this.gain > 0.999999) {
      this.gain = 1
      for (let c = 0; c < out.length; c++)
        if (media[c]) out[c].set(media[c])
      return true
    }
    for (let i = 0; i < out[0].length; i++) {
      if (
        this.enabled &&
        Math.max(Math.abs(key[0]?.[i] || 0), Math.abs(key[1]?.[i] || 0)) >=
          this.threshold
      )
        this.left = this.hold + 1
      const lower = this.left > 0
      if (lower) this.left--
      if (this.release)
        this.gain +=
          ((lower ? this.floor : 1) - this.gain) *
          (lower ? this.attack : this.release)
      for (let c = 0; c < out.length; c++)
        out[c][i] = (media[c]?.[i] || 0) * this.gain
    }
    return true
  }
}
registerProcessor('speech-duck', SpeechDuck)

// BS.1770 K weighting at the studio's fixed 48 kHz sample rate.
// Each channel has independent filter state. Sum powers, never waveforms.
class Weighting {
  a = 0
  b = 0
  c = 0
  d = 0
  filter(x) {
    const y = 1.53512485958697 * x + this.a
    this.a = -2.69169618940638 * x + 1.69065929318241 * y + this.b
    this.b = 1.19839281085285 * x - 0.73248077421585 * y
    const z = y + this.c
    this.c = -2 * y + 1.99004745483398 * z + this.d
    this.d = y - 0.99007225036621 * z
    return z
  }
}
class BusMeter extends AudioWorkletProcessor {
  filters = [new Weighting(), new Weighting()]
  peak = 0
  count = 0
  energy = 0
  blocks = []
  process([input]) {
    for (let i = 0; i < (input[0]?.length || 0); i++) {
      for (let c = 0; c < input.length; c++) {
        const x = input[c][i]
        this.peak = Math.max(this.peak, Math.abs(x))
        const weighted = this.filters[c].filter(x)
        this.energy += weighted * weighted
      }
      if (++this.count === 4800) {
        this.blocks.push(this.energy / 4800)
        if (this.blocks.length > 30) this.blocks.shift()
        const loudness = (n) =>
          this.blocks.length < n
            ? null
            : -0.691 +
              10 *
                Math.log10(this.blocks.slice(-n).reduce((a, b) => a + b, 0) / n)
        this.port.postMessage({
          peak: 20 * Math.log10(this.peak),
          momentary: loudness(4),
          short: loudness(30),
        })
        this.count = this.energy = this.peak = 0
      }
    }
    return true
  }
}
registerProcessor('bus-meter', BusMeter)
