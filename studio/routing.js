'use strict'

// All buses receive post-fader stems. The master mute silences every bus.
let mixes = [],
  duck,
  duckEnabled = false,
  venuePlayer,
  duckUntil = 0
function buildBuses() {
  duck = ctx.createGain()
  const inputs = channels.slice(0, 3).map((c) => c.meter)
  inputs[1].connect(duck)
  inputs[1] = duck
  mixes = ['Live', 'Record', 'Venue', 'Monitor'].map((name, i) => {
    const fader = i === 0 ? channels[3].gain : ctx.createGain()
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
        .connect(fader)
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
    compressor.connect(ceiling).connect(dest)
    return { name, fader, stems, dest, compressor, ceiling }
  })
  mixes.forEach((_, i) => setBusLimit(i, -4))
  monitorGain.connect(ctx.destination)
}
function updateDucking(peak) {
  if (!duck) return
  if (peak > 0.045) duckUntil = performance.now() + 350
  const lower = duckEnabled && performance.now() < duckUntil
  const value = lower ? 0.25 : 1
  if (duck.target !== value) {
    duck.target = value
    duck.gain.setTargetAtTime(value, ctx.currentTime, lower ? 0.025 : 0.18)
  }
}
async function audioRoutes() {
  resume()
  let devices = []
  try {
    devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === 'audiooutput' && d.deviceId,
    )
  } catch {}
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
      btn('Apply audio routing', 'applyRoutes()', 'blue'),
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
  mixes.forEach((mix, m) =>
    mix.stems.forEach((stem, i) => {
      stem.gain.value = +$('bus' + m + i).checked
    }),
  )
  if (venuePlayer) venuePlayer.muted = false
  home()
}
