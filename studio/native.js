'use strict'

// Match engine/protocol.h. The producer owns the pixel region until it
// publishes pending=1. The renderer releases it after the D3D upload.
let outputBuffer = null,
  stats = { backend: 'Disconnected', skipped: 0 },
  connecting = false
const modes = {
  Live: 0,
  Blackout: 1,
  Bars: 2,
  Grid: 3,
  Hold: 4,
  Standby: 0,
  Stage: 0,
}
// Codes 5–7 are published by the Direct3D device recovery loop.
function releaseBlackout(header, port) {
  if (header[9] === 5) {
    toast('Display device is rebuilding. Wait for it to reconnect.')
    return false
  }
  if (header[9] === 6 || header[9] === 7)
    port.backend = header[9] === 7 ? 'WARP' : 'GPU'
  header[9] = 0
  return true
}
function releaseFrameBuffer() {
  if (outputBuffer) {
    native.releaseBuffer(outputBuffer.memory)
    outputBuffer = null
  }
  stats = { backend: 'Disconnected', skipped: 0 }
  connecting = false
}
function initRenderer() {
  native?.addEventListener('sharedbufferreceived', (event) => {
    const memory = event.getBuffer()
    if (event.additionalData.role === "replay") return replayMapping(memory,event.additionalData.id,event.additionalData.config)
    if (event.additionalData.role === "hardware") return hardwareReady(memory,event.additionalData.id)
    if (event.additionalData.role === 'encoder')
      return attachPictures(memory, event.additionalData)
    if (event.additionalData.role === 'recording') {
      const job = active.get('record')
      if (
        !job ||
        job.transfer ||
        job.session !== event.additionalData.session ||
        memory.byteLength !== 4 * 1024 * 1024
      )
        return native.releaseBuffer(memory)
      job.transfer = memory
      return
    }
    if (event.additionalData.role === 'srt') return receiveBuffer(memory)
    if (event.additionalData.role === 'second')
      return secondReady(memory, event.additionalData)
    if (event.additionalData.role === 'stage')
      return stageReady(memory, event.additionalData)
    if (!connecting || memory.byteLength !== 64 + 4096 * 4096 * 4) {
      native.releaseBuffer(memory)
      post('close')
      return
    }
    connecting = false
    outputBuffer = {
      memory,
      header: new Int32Array(memory, 0, 16),
      pixels: new Uint8Array(memory, 64),
    }
    stats = {
      backend: event.additionalData.backend,
      hotkey: event.additionalData.hotkey,
      skipped: 0,
    }
    if (roomLocks[0]) {
      wallMode = 'Blackout'
      outputBuffer.header[3] = 1
    }
    wallWindow = { native: true }
    home()
    routes()
    toast(
      stats.hotkey
        ? 'LED connected · Ctrl+Shift+F11 emergency blackout'
        : 'LED connected · global blackout shortcut unavailable',
    )
  })
}
// Pending clears on upload, before scanout. Avoid losing a static picture
// if it was discarded during blackout release, without flooding a slow GPU.
function staticDelivered(port, signature, now = performance.now()) {
  return (
    signature &&
    signature === port.last &&
    (port.header[11] === port.header[10] || now - port.sentAt < 250)
  )
}
function submitFrame(skipPixels = false) {
  if (!outputBuffer) return
  const { header, pixels } = outputBuffer
  if (header[9] && wallMode !== 'Blackout') {
    wallMode = 'Blackout'
    outputBuffer.last = null
    routes()
    toast(blackoutReason(header) + '. Select Live to release.')
  }
  header[7] = Math.round(Math.min(150, Math.max(0, Number(P.gain ?? 100) || 0)))
  header[8] = Math.round(Math.min(250, Math.max(50, Number(P.gamma) || 100)))
  header[3] = modes[wallMode] ?? 1
  header[4]++
  if (header[3] !== 0) return
  if (skipPixels || header[0] !== 0) {
    stats.skipped++
    return
  }
  if (wallMode === 'Live' && staticDelivered(outputBuffer, led.cached)) return
  try {
    const { width, height } = led
    const data = led.getContext('2d').getImageData(0, 0, width, height)
    pixels.set(data.data)
    header[1] = width
    header[2] = height
    outputBuffer.last = wallMode === 'Live' ? led.cached : null
    outputBuffer.sentAt = performance.now()
    header[10] = outputFrameId
    header[0] = 1
  } catch {
    header[3] = 1
    wallMode = 'Blackout'
    routes()
    toast('Could not transfer LED frame. Output blacked out.')
  }
}
function grid(c, w, h) {
  c.fillStyle = 'black'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i <= 16; i++) {
    c.fillStyle = i === 8 ? '#00ff80' : 'white'
    c.fillRect(Math.min(w - 2, (w * i) / 16), 0, 2, h)
  }
  for (let i = 0; i <= 9; i++) {
    c.fillStyle = 'white'
    c.fillRect(0, Math.min(h - 2, (h * i) / 9), w, 2)
  }
  c.fillStyle = '#00ff80'
  c.fillRect(0, h / 2, w, 2)
}
function calibration() {
  modal(
    'LED calibration',
    field(
      'Brightness %',
      'gain',
      P.gain ?? 100,
      'number',
      'min="0" max="150"',
    ) +
      field(
        'Gamma × 100',
        'gamma',
        P.gamma ?? 100,
        'number',
        'min="50" max="250"',
      ) +
      '<p>These adjustments apply at the Direct3D output. Test patterns bypass calibration.</p>' +
      btn(
        'Apply',
        "P.gain=Math.min(150,Math.max(0,+$('gain').value));P.gamma=Math.min(250,Math.max(50,+$('gamma').value));save();outputs()",
        'blue',
      ),
  )
}
