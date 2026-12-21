'use strict'

// The native sink allowlist in Broadcast.cs must match these identifiers.
const stemIds = ['stem-mic', 'stem-media', 'stem-screen', 'stem-mix']
const stemsActive = () => stemIds.some((id) => active.has(id))
let stemFailed = false,
  gateState = 'Loading',
  selectedBus = 0
function buildStrips() {
  for (const channel of channels.slice(0, 3)) {
    const { gain, meter } = channel
    gain.disconnect(meter)
    let tail = gain
    channel.bands = [120, 1200, 6500].map((hz) => {
      const band = ctx.createBiquadFilter()
      band.type = 'peaking'
      band.frequency.value = hz
      band.Q.value = 1
      tail = tail.connect(band)
      return band
    })
    const comp = (channel.comp = ctx.createDynamicsCompressor())
    comp.threshold.value = -18
    comp.ratio.value = 1
    comp.attack.value = 0.005
    comp.release.value = 0.15
    comp.knee.value = 6
    channel.sync = ctx.createDelay(2)
    tail.connect(comp).connect(channel.sync).connect(meter)
  }
  installGates()
}
async function installGates() {
  try {
    // Fetch on the document thread so WebView2's local host mapping resolves the module.
    const response = await fetch('noise-gate.js')
    if (!response.ok) throw Error('Missing gate module')
    const url = URL.createObjectURL(
      new Blob([await response.text()], { type: 'text/javascript' }),
    )
    try {
      await ctx.audioWorklet.addModule(url)
    } finally {
      URL.revokeObjectURL(url)
    }
    for (const c of channels.slice(0, 3)) {
      const gate = new AudioWorkletNode(ctx, 'studio-gate')
      const last = c.bands.at(-1)
      gate.onprocessorerror = () => {
        gate.disconnect()
        last.disconnect(gate)
        last.connect(c.comp)
        c.gate = null
        gateState = 'Unavailable'
        toast('Noise gate bypassed')
      }
      last.connect(gate).connect(c.comp)
      last.disconnect(c.comp)
      c.gate = gate
    }
    gateState = 'Ready'
  } catch (e) {
    console.warn('Noise gate bypassed', e)
    gateState = 'Unavailable'
  }
  if ($('audioStrips')) audioDesk()
}
// Compressor smooths sustained peaks. The last stage bounds individual samples.
function setBusLimit(i, db) {
  const m = mixes[i]
  db = Math.min(0, Math.max(-40, db))
  m.compressor.threshold.value = db
  m.compressor.knee.value = 0
  m.compressor.attack.value = 0.003
  const peak = 10 ** (db / 20)
  m.ceiling.curve = Float32Array.from({ length: 4097 }, (_, n) =>
    Math.min(peak, Math.max(-peak, n / 2048 - 1)),
  )
}
function deskSlider(id, label, value, min, max, step, action, suffix = '') {
  return (
    '<label class="deskControl"><span>' +
    label +
    '</span><input type="range" id="' +
    id +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '" oninput="' +
    action +
    ";this.nextElementSibling.textContent=this.value+'" +
    suffix +
    '\'"><output>' +
    value +
    suffix +
    '</output></label>'
  )
}
function stripPanel(c, i) {
  const base = 'channels[' + i + ']'
  const control = (
    name,
    label,
    param,
    value,
    min,
    max,
    step = 1,
    suffix = '',
  ) =>
    deskSlider(
      name + i,
      label,
      +value.toFixed(2),
      min,
      max,
      step,
      base + '.' + param + '.setTargetAtTime(+this.value,ctx.currentTime,.01)',
      suffix,
    )
  return (
    '<section><strong>' +
    labels[i] +
    '</strong><meter id="stripPeak' +
    i +
    '" min="-60" max="0" low="-15" high="-4" optimum="-20" value="-60"></meter>' +
    deskSlider(
      'stripLevel' + i,
      'Fader',
      Math.round(c.value * 100),
      0,
      150,
      1,
      'volume(' + i + ',this.value/100)',
      '%',
    ) +
    btn(
      c.muted ? 'Unmute' : 'Mute',
      'mute(' + i + ');audioDesk()',
      c.muted ? 'danger' : '',
    ) +
    '<h4>Parametric EQ</h4>' +
    c.bands
      .map((b, j) => {
        const path = 'bands[' + j + '].'
        return (
          '<div class="eqGroup">' +
          control(
            'freq' + j,
            ['Low', 'Mid', 'High'][j],
            path + 'frequency',
            b.frequency.value,
            30,
            18000,
            1,
            ' Hz',
          ) +
          control(
            'gain' + j,
            'Gain',
            path + 'gain',
            b.gain.value,
            -15,
            15,
            0.5,
            ' dB',
          ) +
          control('width' + j, 'Q', path + 'Q', b.Q.value, 0.2, 12, 0.1) +
          '</div>'
        )
      })
      .join('') +
    '<h4>Dynamics and sync</h4>' +
    (c.gate
      ? control(
          'gate',
          'Gate',
          'gate.parameters.get(&quot;threshold&quot;)',
          c.gate.parameters.get('threshold').value,
          -90,
          0,
          1,
          ' dB',
        )
      : '<p>Gate · ' + gateState + '</p>') +
    control(
      'threshold',
      'Threshold',
      'comp.threshold',
      c.comp.threshold.value,
      -60,
      0,
      1,
      ' dB',
    ) +
    control(
      'ratio',
      'Ratio',
      'comp.ratio',
      c.comp.ratio.value,
      1,
      20,
      0.5,
      ':1',
    ) +
    deskSlider(
      'sync' + i,
      'Delay',
      Math.round(c.sync.delayTime.value * 1000),
      0,
      2000,
      1,
      base +
        '.sync.delayTime.setTargetAtTime(this.value/1000,ctx.currentTime,.02)',
      ' ms',
    ) +
    btn('Reset strip', 'resetStrip(' + i + ')') +
    '</section>'
  )
}
function resetStrip(i) {
  const c = channels[i]
  const reset = (param, value) => {
    param.cancelScheduledValues(ctx.currentTime)
    param.value = value
  }
  c.bands.forEach((b, j) => {
    reset(b.frequency, [120, 1200, 6500][j])
    reset(b.Q, 1)
    reset(b.gain, 0)
  })
  reset(c.sync.delayTime, 0)
  reset(c.comp.threshold, -18)
  reset(c.comp.ratio, 1)
  if (c.gate) reset(c.gate.parameters.get('threshold'), -90)
  audioDesk()
}
function audioDesk() {
  resume()
  modal(
    'Audio Studio',
    '<div class="audioTools">' +
      btn('Routing', 'audioRoutes()') +
      btn('Broadcast mixes', 'productionAudio()', 'blue') +
      btn('Headphones', 'headphonePanel()') +
      btn('Voice settings', 'audioSettings()') +
      '<div class="grow"></div><span id="stemControls"></span></div>' +
      '<p>Changes are live for this session. Gate at −90 dB and ratio at 1:1 disable dynamics. Delay adds to voice settings.</p>' +
      '<div id="audioStrips">' +
      channels.slice(0, 3).map(stripPanel).join('') +
      '</div>' +
      '<div id="busDesk"></div><p>Multitrack saves stereo microphone, media, screen and Record mix files. Record routing and master mute apply. Use headphones for monitoring.</p>',
  )
  showBus(selectedBus)
  stemStatus()
}
function showBus(i) {
  selectedBus = i
  const m = mixes[i]
  $('busDesk').innerHTML =
    '<div class="audioTools">' +
    mixes
      .map((x, n) => btn(x.name, 'showBus(' + n + ')', i === n ? 'blue' : ''))
      .join('') +
    deskSlider(
      'busLimit',
      'Limiter',
      m.compressor.threshold.value,
      -40,
      0,
      1,
      'setBusLimit(' + i + ',+this.value)',
      ' dB',
    ) +
    '</div><div class="sendGrid">' +
    m.stems
      .map((s, j) => {
        const ref = 'mixes[' + i + '].stems[' + j + ']'
        return (
          '<section><strong>' +
          labels[j] +
          '</strong> · ' +
          (s.gain.value ? 'Routed' : 'Off') +
          deskSlider(
            'send' + j,
            'Send',
            Math.round(s.trim.gain.value * 100),
            0,
            120,
            1,
            ref + '.trim.gain.value=this.value/100',
            '%',
          ) +
          deskSlider(
            'pan' + j,
            'Pan',
            Math.round(s.pan.pan.value * 100),
            -100,
            100,
            1,
            ref + '.pan.pan.value=this.value/100',
          ) +
          '</section>'
        )
      })
      .join('') +
    '</div>'
}
function stemStatus() {
  const jobs = stemIds.map((id) => active.get(id)).filter(Boolean)
  const running =
    jobs.length === 4 && jobs.every((j) => j.rec.state === 'recording')
  const saving = jobs.some((j) => j.stopping)
  $('studioMixer').classList.toggle('danger', !!jobs.length)
  if ($('stemControls'))
    $('stemControls').innerHTML = saving
      ? 'Saving tracks…'
      : jobs.length
        ? btn(
            running ? 'Stop 4 tracks' : 'Cancel start',
            'stopStems()',
            'danger',
          )
        : btn('Record 4 tracks', 'startStems()', 'blue')
}
function startStems() {
  if (stemsActive()) return
  if (!native || !MediaRecorder.isTypeSupported('audio/webm;codecs=opus'))
    return toast('Multitrack requires the Windows app and Opus support')
  resume()
  stemFailed = false
  for (const [i, id] of stemIds.entries()) {
    const stream =
      i === 3 ? mixes[1].dest.stream : mixes[1].stems[i].track.stream
    start(id, 'opus', null, null, stream)
    if (!active.has(id)) break
  }
  stemStatus()
}
// Open every destination before starting the four encoders in one JS task.
function readyStem(job) {
  job.prepared = true
  const jobs = stemIds.map((id) => active.get(id))
  if (
    !jobs.every((j) => j?.prepared && !j.stopping && j.rec.state === 'inactive')
  )
    return
  for (const j of jobs) {
    try {
      j.rec.start(250)
    } catch {
      post('stop', j.id)
      fail(j.id)
      return
    }
  }
  stemStatus()
}
function stopStems() {
  stemIds.forEach(stop)
  stemStatus()
}
function finishStem(error) {
  if (error) {
    stemFailed = true
    stopStems()
  }
  if (!stemsActive() && !stemFailed)
    toast('Four audio tracks saved to ' + info.folder)
  stemStatus()
}
