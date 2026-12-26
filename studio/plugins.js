'use strict'
let pluginDraft = null,
  pluginLive = null,
  pluginRequest = 0
function stopPlugin(slot) {
  if (!slot) return
  clearTimeout(slot.timeout)
  slot.worker.terminate()
  if (slot === pluginDraft) pluginDraft = null
  if (slot === pluginLive) {
    pluginLive = null
    revision++
    layerStatus()
  }
  pluginStatus()
}
function resetPlugins() {
  pluginRequest++
  stopPlugin(pluginDraft)
  stopPlugin(pluginLive)
}
function pluginStatus() {
  if (!$('pluginStatus')) return
  $('pluginStatus').textContent = pluginLive
    ? 'On air · ' +
      pluginLive.name +
      ' · ' +
      ['main', 'vertical', 'wall'].filter((k) => pluginLive[k]).join(' / ')
    : 'Off air'
  $('pluginStatus').classList.toggle('pg', !!pluginLive)
  $('pluginClear').disabled = !pluginLive
  $('pluginTake').disabled = pluginDraft ? !pluginDraft.ready : !pluginLive
  $('pluginTake').textContent =
    pluginLive && !pluginDraft ? 'Update live' : 'Take plugin'
  $('pluginName').textContent = pluginDraft?.name || 'No preview selected'
}
function pluginPanel() {
  const d = pluginDraft || pluginLive
  modal(
    'Graphics plugins',
    '<div class="row"><strong id="pluginStatus"></strong><span class="grow"></span><button id="pluginClear" class="danger" onclick="stopPlugin(pluginLive)">Clear live</button></div>' +
      '<canvas id="pluginDemo" width="800" height="450" style="width:100%;max-height:30vh;object-fit:contain"></canvas>' +
      '<div class="row"><strong id="pluginName"></strong><span class="grow"></span>' +
      btn('Try sample', 'loadPlugin()') +
      '</div>' +
      '<label>Load .wasm<input type="file" accept=".wasm" onchange="if(this.files.length){loadPlugin(this.files[0]);this.value=\'\'}"></label>' +
      field(
        'Caption',
        'pluginTitle',
        d?.title ?? 'Live poll · {value}%',
        'text',
        'maxlength="80"',
      ) +
      '<label>Value <output id="pluginValueOut">' +
      (d?.value ?? 68) +
      '</output><input id="pluginValue" type="range" min="0" max="100" value="' +
      (d?.value ?? 68) +
      '" oninput="$(\'pluginValueOut\').textContent=this.value"></label>' +
      field('Accent', 'pluginColor', d?.color ?? '#357aff', 'color') +
      check('Program and recording', 'pluginMain', d?.main ?? true) +
      check('Portrait', 'pluginPortrait', d?.vertical ?? false) +
      check('LED in Live mode', 'pluginWall', d?.wall ?? false) +
      '<div class="modalFooter row"><button id="pluginTake" class="blue" onclick="takePlugin()">Take plugin</button>' +
      btn('Unload preview', 'unloadPreview()') +
      btn('Stop all plugins', 'stopAllPluginsConfirm()', 'danger') +
      '</div>' +
      '<p>Omega graphics ABI 1 · Load trusted WebAssembly files up to 64 KiB. A take replaces the live plugin. Plugins unload when you open another show.</p>',
  )
  pluginStatus()
}
async function stopAllPluginsConfirm() {
  if (
    pluginLive &&
    !(await askConfirm('Stop the live graphics plugin and clear preview?', {
      title: 'Stop all plugins',
      confirmText: 'Stop all',
      danger: true,
    }))
  )
    return
  resetPlugins()
}
function unloadPreview() {
  pluginRequest++
  stopPlugin(pluginDraft)
}
function pluginInputs() {
  return {
    title: $('pluginTitle').value,
    value: +$('pluginValue').value,
    color: $('pluginColor').value,
    main: $('pluginMain').checked,
    vertical: $('pluginPortrait').checked,
    wall: $('pluginWall').checked,
  }
}
async function loadPlugin(file) {
  const request = ++pluginRequest
  const panel = $('pluginDemo')
  try {
    if (
      file &&
      (file.size > 65536 || !file.name.toLowerCase().endsWith('.wasm'))
    )
      throw Error()
    const bytes = await (file
      ? file.arrayBuffer()
      : fetch('assets/poll.wasm').then((r) => r.arrayBuffer()))
    if (request !== pluginRequest || !panel?.isConnected) return
    if (bytes.byteLength > 65536) throw Error()
    const worker = new Worker('plugin-worker.js')
    stopPlugin(pluginDraft)
    const slot = (pluginDraft = {
      worker,
      bytes,
      name: file?.name || 'Live poll',
      start: performance.now(),
      commands: [],
      ...pluginInputs(),
    })
    worker.onerror = (e) => {
      e.preventDefault()
      pluginFault(slot)
    }
    worker.onmessage = ({ data }) => {
      if (slot !== pluginDraft && slot !== pluginLive) return
      clearTimeout(slot.timeout)
      if (data.failed) return pluginFault(slot)
      slot.commands = data.commands
      slot.busy = false
      if (!slot.ready) {
        slot.ready = true
        pluginStatus()
      }
      if (slot === pluginLive) revision++
    }
    pluginStatus()
    tickPlugin(slot, performance.now())
  } catch {
    toast('Cannot load plugin · choose a .wasm file up to 64 KiB')
  }
}
function pluginFault(slot) {
  if (slot !== pluginDraft && slot !== pluginLive) return
  stopPlugin(slot)
  toast('Plugin stopped · incompatible module, invalid drawing or timeout')
}
function tickPlugin(slot, now) {
  if (!slot || slot.busy || now - slot.last < 65) return
  slot.busy = true
  slot.last = now
  slot.timeout = setTimeout(() => pluginFault(slot), slot.ready ? 500 : 3000)
  slot.worker.postMessage({
    bytes: slot.bytes,
    time: Math.floor(now - slot.start),
    value: slot.value,
  })
  slot.bytes = null
}
function takePlugin() {
  if (!pluginDraft?.ready && (pluginDraft || !pluginLive)) return
  const settings = pluginInputs()
  if (!settings.main && !settings.vertical && !settings.wall)
    return toast('Choose at least one output')
  if (!pluginDraft) {
    Object.assign(pluginLive, settings)
    revision++
    pluginStatus()
    return
  }
  if (settings.value !== pluginDraft.value)
    return toast('Wait for the preview to update')
  stopPlugin(pluginLive)
  pluginLive = Object.assign(pluginDraft, settings)
  pluginDraft = null
  $('layers').classList.add('danger')
  revision++
  pluginStatus()
}
function paintPlugin(c, slot, w, h) {
  c.save()
  c.scale(w / 1000, h / 1000)
  const colors = ['#0b1426', slot.color, '#ffffff', '#97aeca']
  for (const [label, x, y, width, height, color] of slot.commands) {
    c.fillStyle = colors[color]
    if (label) {
      c.save()
      c.scale(h / w, 1)
      c.font = 'bold ' + height * 0.85 + 'px "Segoe UI",sans-serif'
      c.textBaseline = 'middle'
      c.fillText(
        slot.title.replaceAll('{value}', String(slot.value)),
        (x * w) / h,
        y + height / 2,
        (width * w) / h,
      )
      c.restore()
    } else c.fillRect(x, y, width, height)
  }
  c.restore()
}
function pluginFrame(now) {
  tickPlugin(pluginLive, now)
  const canvas = $('pluginDemo')
  if (!canvas || !$('panel').open) return
  const previewSlot = pluginDraft || pluginLive
  if (pluginDraft) {
    Object.assign(pluginDraft, pluginInputs())
    tickPlugin(pluginDraft, now)
  }
  const c = canvas.getContext('2d')
  c.fillStyle = 'black'
  c.fillRect(0, 0, 800, 450)
  paint(c, P.scenes[P.program], 800, 450)
  if (previewSlot) {
    const shown = pluginDraft ? pluginDraft : { ...pluginLive, ...pluginInputs() }
    paintPlugin(c, shown, 800, 450)
  }
}
