'use strict'

// All buses receive post-fader stems. The master mute silences every bus.
let mixes = [],
  duckEnabled = false,
  venuePlayer
function buildBuses() {
  const inputs = channels.slice(0, 3).map((c) => c.meter)
  mixes = ['Live A', 'Record', 'Venue', 'Monitor', 'Live B'].map((name, i) => {
    const fader = i === 0 ? channels[3].gain : ctx.createGain()
    const trim = ctx.createGain(),
      sync = ctx.createDelay(2)
    // Master mute must also silence audio already buffered for sync.
    trim.connect(sync)
    if (i === 3) {
      // Both monitor paths pass through the master mute and limiter.
      monitorProgram = ctx.createGain()
      sync.connect(monitorProgram).connect(fader)
      for (const c of channels.slice(0, 3)) {
        c.pfl = ctx.createGain()
        c.pfl.gain.value = 0
        c.inputMeter.connect(c.pfl).connect(fader)
      }
    } else sync.connect(fader)
    const stems = inputs.map((input) => {
      const gain = ctx.createGain()
      input.connect(gain)
      gain.trim = ctx.createGain()
      gain.pan = ctx.createStereoPanner()
      gain.listen = ctx.createGain()
      gain
        .connect(gain.trim)
        .connect(gain.pan)
        .connect(gain.listen)
        .connect(trim)
      if (i === 1) {
        gain.master = ctx.createGain()
        gain.track = ctx.createMediaStreamDestination()
        gain.listen.connect(gain.master).connect(gain.track)
      }
      return gain
    })
    const compressor = i === 0 ? limiter : ctx.createDynamicsCompressor()
    if (i === 0) channels[3].meter.connect(compressor)
    else fader.connect(compressor)
    compressor.threshold.value = -4
    compressor.ratio.value = 16
    const dest =
      i === 0
        ? destination
        : i === 3
          ? monitorGain
          : ctx.createMediaStreamDestination()
    const ceiling = ctx.createWaveShaper()
    // Take the archive feed before switching so replay cannot record itself.
    const liveGate = ctx.createGain(), air = ctx.createGain()
    compressor.connect(ceiling).connect(liveGate).connect(air).connect(dest)
    return {
      name,
      fader,
      stems,
      dest,
      compressor,
      ceiling, liveGate, air,
      trim,
      sync,
      duck: true,
      hold: -Infinity,
    }
  })
  mixes.forEach((_, i) => setBusLimit(i, -4))
  monitorGain.connect(ctx.destination)
  installBusProcessors()
}
let routingToken = 0
async function audioRoutes() {
  resume()
  const token = ++routingToken
  const prevKind = panelKind
  const wasOpen = $('panel').open
  let devices = []
  try {
    devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === 'audiooutput' && d.deviceId,
    )
  } catch {}
  if (token !== routingToken) return
  if (wasOpen && (!$('panel').open || panelKind !== prevKind)) return
  const table = mixes
    .map(
      (mix, m) =>
        '<tr><th>' +
        mix.name +
        '</th>' +
        mix.stems
          .map(
            (stem, i) =>
              '<td><input type="checkbox" aria-label="' +
              mix.name +
              ' ' +
              labels[i] +
              '" id="bus' +
              m +
              i +
              '" ' +
              (stem.gain.value ? 'checked' : '') +
              '></td>',
          )
          .join('') +
        '</tr>',
    )
    .join('')
  modal(
    'Audio routing',
    '<div class="audioTools">' +
      btn('‹ Audio Studio', 'audioDesk()') +
      '</div>' +
      '<table class="routing"><thead><tr><th>Mix</th><th>Mic</th><th>Media</th><th>Screen</th></tr></thead><tbody>' +
      table +
      '</tbody></table>' +
      check('Lower music under speech', 'duck', duckEnabled) +
      '<label>Venue audio<select id="venueDevice"><option value="">Off</option>' +
      devices
        .map(
          (d, i) =>
            '<option value="' +
            esc(d.deviceId) +
            '" ' +
            (venuePlayer?.sinkId === d.deviceId ? 'selected' : '') +
            '>' +
            esc(d.label || 'Device ' + (i + 1)) +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      '<p>Use headphones for monitoring. Select a dedicated sound device for the venue. Master mute silences every mix. Routing resets on restart.</p>' +
      '<div class="modalFooter row"><span class="grow"></span>' +
      btn('Apply audio routing', 'applyRoutes()', 'blue') +
      '</div>',
  )
}
async function applyRoutes() {
  const id = $('venueDevice').value
  let next
  if (id && id !== venuePlayer?.sinkId) {
    try {
      next = new Audio()
      next.srcObject = mixes[2].dest.stream
      next.muted = true
      await next.setSinkId(id)
      await next.play()
    } catch {
      next?.pause()
      return toast('Venue device unavailable. Check audio output permissions.')
    }
  }
  if (!$('venueDevice')) {
    next?.pause()
    return
  }
  if (!id || next) {
    venuePlayer?.pause()
    venuePlayer = next
  }
  duckEnabled = $('duck').checked
  configureDucking()
  mixes.forEach((mix, m) =>
    mix.stems.forEach((stem, i) => {
      stem.gain.value = +$('bus' + m + i).checked
    }),
  )
  if (venuePlayer) venuePlayer.muted = false
  home()
}
