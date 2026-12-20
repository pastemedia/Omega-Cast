'use strict'
// Omega Cast graphics ABI 1. No WASI, network, host memory or project imports.
let render, commands
function restrict(bytes) {
  if (bytes.length > 65536) throw Error()
  let p = 8
  while (p < bytes.length) {
    const id = bytes[p++]
    // No defined memory, tables, start function or data segments.
    if (![0, 1, 2, 3, 6, 7, 10].includes(id)) throw Error()
    let n = 0,
      scale = 1
    for (;;) {
      if (p >= bytes.length || scale > 2 ** 28) throw Error()
      const b = bytes[p++]
      n += (b & 127) * scale
      if (!(b & 128)) break
      scale *= 128
    }
    p += n
    if (p > bytes.length) throw Error()
  }
}
function add(kind, x, y, w, h, color) {
  if (
    commands.length >= 64 ||
    ![x, y, w, h, color].every(Number.isInteger) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > 1000 ||
    y + h > 1000 ||
    color < 0 ||
    color > 3
  )
    throw Error()
  commands.push([kind, x, y, w, h, color])
}
self.onmessage = async ({ data }) => {
  try {
    if (data.bytes) {
      restrict(new Uint8Array(data.bytes))
      const mod = await WebAssembly.compile(data.bytes)
      for (const entry of WebAssembly.Module.imports(mod))
        if (
          entry.module !== 'omega' ||
          entry.kind !== 'function' ||
          !['rect', 'label'].includes(entry.name)
        )
          throw Error()
      const api = Object.create(null)
      api.rect = (x, y, w, h, color) => add(0, x, y, w, h, color)
      api.label = (x, y, w, h, color) => add(1, x, y, w, h, color)
      const instance = await WebAssembly.instantiate(mod, { omega: api })
      render = instance.exports.render
      if (typeof render !== 'function') throw Error()
    }
    commands = []
    render(data.time, data.value)
    self.postMessage({ commands })
  } catch {
    self.postMessage({ failed: true })
  }
}
