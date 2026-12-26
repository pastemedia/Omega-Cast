'use strict'
const speechSettings = {
  threshold: -27,
  depth: 12,
  attack: 25,
  hold: 350,
  release: 180,
}
let processorStatus = 'Loading'
function configureDucking() {
  for (const m of mixes)
    m.processor?.port.postMessage({
      ...speechSettings,
      enabled: duckEnabled && m.duck,
    })
}
async function installBusProcessors() {
  try {
    const response = await fetch('bus-processors.js')
    if (!response.ok) throw Error('Missing audio module')
    const url = URL.createObjectURL(
      new Blob([await response.text()], { type: 'text/javascript' }),
    )
    try {
      await ctx.audioWorklet.addModule(url)
    } finally {
      URL.revokeObjectURL(url)
    }
    const stereo = { channelCount: 2, channelCountMode: 'explicit' }
    for (const [i, m] of mixes.entries()) {
      const media = channels[1].meter
      const node = new AudioWorkletNode(ctx, 'speech-duck', {
        ...stereo,
        numberOfInputs: 2,
        outputChannelCount: [2],
      })
      node.onprocessorerror = () => {
        node.disconnect()
        media.disconnect(node)
        m.stems[0].listen.disconnect(node)
        media.connect(m.stems[1])
        m.processor = null
        toast(m.name + ' ducking bypassed')
      }
      media.connect(node)
      m.stems[0].listen.connect(node, 0, 1)
      node.connect(m.stems[1])
      media.disconnect(m.stems[1])
      m.processor = node
      // Meter is a terminal tap. A metering fault cannot interrupt program audio.
      const meter = new AudioWorkletNode(ctx, 'bus-meter', {
        ...stereo,
        numberOfOutputs: 0,
      })
      m.air.connect(meter)
      meter.onprocessorerror = () => {
        m.reading = null
        toast(m.name + ' meter unavailable')
      }
      meter.port.onmessage = ({ data }) => {
        m.reading = data
        m.hold = Math.max(m.hold, data.peak)
        renderReading(m, i)
      }
      m.meter = meter
    }
    processorStatus = 'Ready'
  } catch (e) {
    processorStatus = 'Unavailable'
    console.warn('Bus processing unavailable', e)
  }
  configureDucking()
  if ($('broadcastMixes')) productionAudio()
}
function renderReading(m, i) {
  const row = $('broadcastLevel' + i)
  if (!row) return
  const value = (n) =>
    n == null ? '…' : !Number.isFinite(n) || n < -99 ? '−∞' : n.toFixed(1)
  const r = m.reading
  row.querySelector('meter').value = Math.max(-60, r?.peak ?? -60)
  row.querySelector('output').textContent = r
    ? [r.momentary, r.short, r.peak, m.hold].map(value).join('  ')
    : processorStatus === 'Loading'
      ? 'Loading'
      : 'Unavailable'
}
function chooseBroadcast(i, select) {
  const t = targets[i]
  if (active.has(String(i))) {
    select.value = t.audioBus || 0
    select.disabled = true
    return toast('Stop this stream before switching mixes.')
  }
  t.audioBus = select.value === '4' ? 4 : 0
}
function productionAudio() {
  resume()
  const controls = [
    ['threshold', 'Threshold', -60, -6, ' dB'],
    ['depth', 'Reduction', 1, 36, ' dB'],
    ['attack', 'Attack', 1, 200, ' ms'],
    ['hold', 'Hold', 0, 1500, ' ms'],
    ['release', 'Release', 20, 2000, ' ms'],
  ]
  modal(
    'Broadcast mixes',
    `
    <div class="audioTools"><button onclick="audioDesk()">‹ Audio Studio</button>
    <button onclick="mixes.forEach(m=>{m.hold=-Infinity;renderReading(m)})">Reset peaks</button></div>
    <div id="broadcastMixes">
    <p>Assign each destination before going live. Active streams keep their mix through retries.</p>
    <div class="broadcastRoutes">${targets.map((t, i) => `<label>${esc(t.name)}<select id="routeLive${i}" onchange="chooseBroadcast(${i},this)" ${active.has(String(i)) ? 'disabled' : ''}><option value="0">Live A</option><option value="4" ${t.audioBus === 4 ? 'selected' : ''}>Live B</option></select></label>`).join('')}</div>
    <h3>Output levels</h3>
    <p>Momentary / short-term LUFS · Sample peak / held peak in dBFS</p>
    ${mixes
      .map(
        (
          m,
          i,
        ) => `<div class="outputLevel" id="broadcastLevel${i}"><strong>${m.name}</strong>
    <div><meter aria-label="${esc(m.name)} level" min="-60" max="0" low="-12" high="-3" optimum="-18"></meter><output></output></div>
    <div>${deskSlider('trimBus' + i, 'Trim', Math.round(20 * Math.log10(m.trim.gain.value)), -24, 6, 1, 'mixes[' + i + '].trim.gain.value=10**(+this.value/20)', ' dB')}
    ${deskSlider('delayBus' + i, 'Delay', Math.round(m.sync.delayTime.value * 1000), 0, 2000, 1, 'mixes[' + i + '].sync.delayTime.linearRampToValueAtTime(this.value/1000,ctx.currentTime+.04)', ' ms')}</div>
    <label><input type="checkbox" id="duckBus${i}" ${m.duck ? 'checked' : ''} onchange="mixes[${i}].duck=this.checked;configureDucking()"> Duck</label></div>`,
      )
      .join('')}
    <h3>Lower music under speech</h3>
    <p>Only routed microphones trigger ducking. Settings apply live for this session. Adjust delay off air.</p>
    <div class="duckGrid"><label><input id="enableSpeech" type="checkbox" ${duckEnabled ? 'checked' : ''} onchange="duckEnabled=this.checked;configureDucking()"> Enable · ${processorStatus}</label>
    ${controls.map(([key, label, min, max, unit]) => deskSlider('speech' + key, label, speechSettings[key], min, max, 1, 'speechSettings.' + key + '=+this.value;configureDucking()', unit)).join('')}</div></div>`,
  )
  mixes.forEach(renderReading)
}
