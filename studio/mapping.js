'use strict'
const wallB = { device: '', buffer: null, pending: false, mode: 'Blackout' }
const mapDefaults = () => ({
  enabled: false,
  cols: 4,
  rows: 3,
  crop: [0, 0, 100, 100],
  pins: [0, 0, 100, 0, 100, 100, 0, 100],
  edge: [0, 0, 0, 0],
  rgb: [100, 100, 100],
  gamma: 100,
  grade: [0, 100, 100, 0],
  rotate: 0,
  order: Array.from({ length: 12 }, (_, i) => i),
})
function validMap(m) {
  const integer = (x, a, b) => Number.isInteger(x) && x >= a && x <= b
  const list = (l, n, max, min = 0) =>
    Array.isArray(l) &&
    l.length === n &&
    l.every((x) => Number.isFinite(x) && x >= min && x <= max)
  if (
    typeof m?.enabled !== 'boolean' ||
    !integer(m.cols, 1, 24) ||
    !integer(m.rows, 1, 16) ||
    !list(m.crop, 4, 100) ||
    !list(m.pins, 8, 100) ||
    !list(m.edge, 4, 50) ||
    !list(m.rgb, 3, 150) ||
    !integer(m.gamma, 50, 250) ||
    (m.grade !== undefined &&
      (!list(m.grade, 4, 200, -50) ||
        m.grade[0] > 50 ||
        m.grade[1] < 0 ||
        m.grade[2] < 0 ||
        Math.abs(m.grade[3]) > 50)) ||
    !integer(m.rotate, 0, 3) ||
    !Array.isArray(m.order) ||
    m.order.length !== m.cols * m.rows ||
    !m.order.every((i) => integer(i, -1, m.order.length - 1))
  )
    return false
  const [x, y, w, h] = m.crop
  if (w < 1 || h < 1 || x + w > 100 || y + h > 100) return false
  const p = m.pins
  for (let i = 0; i < 8; i += 2) {
    const j = (i + 2) % 8,
      k = (i + 4) % 8
    if (
      (p[j] - p[i]) * (p[k + 1] - p[j + 1]) -
        (p[j + 1] - p[i + 1]) * (p[k] - p[j]) <
      25
    )
      return false
  }
  return true
}
function normalizeMaps() {
  P.maps = [0, 1].map((i) =>
    validMap(P.maps?.[i]) ? { ...mapDefaults(), ...P.maps[i] } : mapDefaults(),
  )
  if (!Number.isInteger(P.wallB) || !P.scenes[P.wallB]) P.wallB = -1
}
// Column-major projective transform from the unit square to four output pins.
function pinMatrix(pins) {
  const [a, b, c, d, e, f, g, h] = pins.map((v) => v / 100)
  const x = c - e,
    y = d - f,
    u = g - e,
    v = h - f,
    s = a - c + e - g,
    t = b - d + f - h
  const det = x * v - u * y,
    k = (s * v - u * t) / det,
    l = (x * t - s * y) / det
  return [
    c - a + k * c,
    d - b + k * d,
    k,
    g - a + l * g,
    h - b + l * h,
    l,
    a,
    b,
    1,
  ]
}
function createMapper() {
  const canvas = surface(1, 1)
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) throw Error('WebGL 2 unavailable')
  const program = gl.createProgram()
  function shader(type, source) {
    const obj = gl.createShader(type)
    gl.shaderSource(obj, '#version 300 es\n' + source)
    gl.compileShader(obj)
    if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(obj))
    gl.attachShader(program, obj)
  }
  shader(
    gl.VERTEX_SHADER,
    `
    uniform mat3 pins;
    out vec3 projection;
    void main(){
      vec2 pos=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      projection=inverse(pins)*vec3(pos,1.);
      gl_Position=vec4(pos*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `
    precision highp float;
    uniform sampler2D sourceImage, tiles;
    uniform vec4 crop, edges, grade;
    uniform vec3 balance;
    uniform float gammaValue;
    uniform int turn;
    in vec3 projection;
    out vec4 result;
    void main(){
      result=vec4(0.,0.,0.,1.);
      vec3 p=projection;
      if(p.z<=0.)return;
      vec2 uv=p.xy/p.z;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return;
      vec2 size=vec2(textureSize(tiles,0));
      vec2 cell=uv*size;
      vec3 tile=texelFetch(tiles,ivec2(cell),0).rgb;
      if(tile.b<0.5)return;
      vec2 q=(round(tile.rg*255.)+fract(cell))/size;
      if(turn==1)q=vec2(q.y,1.-q.x);
      else if(turn==2)q=1.-q;
      else if(turn==3)q=vec2(1.-q.y,q.x);
      vec3 color=texture(sourceImage,crop.xy+q*crop.zw).rgb;
      vec4 ramps=smoothstep(vec4(0.),max(edges,vec4(0.000001)),vec4(uv,1.-uv));
      float luma=dot(color,vec3(0.2126,0.7152,0.0722));
      color=mix(vec3(luma),color,grade.z);
      color=(color-0.5)*grade.y+0.5+grade.x;
      color*=vec3(1.+grade.w,1.,1.-grade.w);
      color=clamp(color*balance,0.,1.);
      if(gammaValue!=1.)color=pow(color,vec3(1./gammaValue));
      result.rgb=color*ramps.x*ramps.y*ramps.z*ramps.w;
    }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const locations = new Map()
  const uniform = (name) => {
    if (!locations.has(name))
      locations.set(name, gl.getUniformLocation(program, name))
    return locations.get(name)
  }
  let tileKey,
    sourceWidth = 0,
    sourceHeight = 0
  for (const [i, name] of ['sourceImage', 'tiles'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, key, i ? gl.NEAREST : gl.LINEAR)
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE)
    gl.uniform1i(uniform(name), i)
  }
  return (source, target, m) => {
    if (gl.isContextLost()) throw Error('Mapping context lost')
    const w = target.width,
      h = target.height
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
    gl.activeTexture(gl.TEXTURE0)
    if (sourceWidth === source.width && sourceHeight === source.height) {
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      )
    } else {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      )
      sourceWidth = source.width
      sourceHeight = source.height
    }
    const key = m.cols + ':' + m.order.join(',')
    if (key !== tileKey) {
      gl.activeTexture(gl.TEXTURE1)
      const lut = new Uint8Array(m.order.length * 4)
      m.order.forEach((n, i) => {
        if (n >= 0)
          lut.set([n % m.cols, Math.floor(n / m.cols), 255, 255], 4 * i)
      })
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        m.cols,
        m.rows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        lut,
      )
      tileKey = key
    }
    gl.uniform4fv(
      uniform('grade'),
      (m.grade || [0, 100, 100, 0]).map((v) => v / 100),
    )
    gl.uniformMatrix3fv(uniform('pins'), false, pinMatrix(m.pins))
    gl.uniform4fv(
      uniform('crop'),
      m.crop.map((x) => x / 100),
    )
    gl.uniform4fv(
      uniform('edges'),
      m.edge.map((x) => x / 100),
    )
    gl.uniform3fv(
      uniform('balance'),
      m.rgb.map((x) => x / 100),
    )
    gl.uniform1f(uniform('gammaValue'), m.gamma / 100)
    gl.uniform1i(uniform('turn'), m.rotate)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.getError() !== gl.NO_ERROR) throw Error('Mapping failed')
    target.getContext('2d').drawImage(canvas, 0, 0)
  }
}
let projectWall
function compositeWall(target, route, m, index = 0) {
  const scale =
    target.id === 'mapImage'
      ? Math.min(1, 960 / Math.max(P.width, P.height))
      : 1
  const w = Math.max(1, Math.round(P.width * scale)),
    h = Math.max(1, Math.round(P.height * scale))
  const raw = (target.raw ??= surface(w, h))
  raw.isWall = true
  raw.wallIndex = index
  if (raw.width !== w || raw.height !== h) {
    raw.width = w
    raw.height = h
    raw.cached = null
  }
  if (target.id === 'mapImage' && $('mapPattern')?.value === '1')
    calibrationChart(raw)
  else draw(raw, P.scenes[route < 0 ? P.program : route], route < 0, P.fit)
  if (target.cached && target.cached === raw.cached && target.applied === m)
    return
  if (m.enabled) {
    projectWall ??= createMapper()
    projectWall(raw, target, m)
  } else
    target.getContext('2d').drawImage(raw, 0, 0, target.width, target.height)
  target.applied = m
  target.cached = raw.cached
}
function drawWall(target, index) {
  target.isWall = true
  target.wallIndex = index
  const route = index ? P.wallB : P.wall
  if (!P.maps[index].enabled) {
    draw(target, P.scenes[route < 0 ? P.program : route], route < 0, P.fit)
    return
  }
  try {
    compositeWall(target, route, P.maps[index], index)
  } catch {
    target.getContext('2d').fillStyle = 'black'
    target.getContext('2d').fillRect(0, 0, target.width, target.height)
    if (index) setSecond('Blackout')
    else setMode('Blackout')
    toast('Mapping unavailable · wall blacked out')
  }
}
function connectSecond() {
  const device = info.screens[$('wallBDevice').value]?.id
  if (wallB.pending || wallB.buffer) return
  if (
    !device ||
    device === confidence.device ||
    ((connecting || wallWindow) && selected === device)
  )
    return toast('Choose a free extended monitor for Wall B')
  wallB.device = device
  wallB.pending = true
  post('selectSecond', device)
}
function closeSecond() {
  if (wallB.buffer) native.releaseBuffer(wallB.buffer)
  Object.assign(wallB, {
    pending: false,
    device: '',
    buffer: null,
    mode: 'Blackout',
    header: null,
    pixels: null,
    last: null,
  })
  refreshWallControls()
}
function secondReady(memory, data) {
  if (!wallB.pending || memory.byteLength !== 64 + 4096 * 4096 * 4) {
    native.releaseBuffer(memory)
    post('closeSecond')
    return
  }
  Object.assign(wallB, {
    buffer: memory,
    backend: data.backend,
    hotkey: data.hotkey,
    pending: false,
    header: new Int32Array(memory, 0, 16),
    pixels: new Uint8Array(memory, 64),
    mode: 'Blackout',
    last: null,
  })
  wallB.header[3] = 1
  refreshWallControls()
  toast(
    data.hotkey
      ? 'Wall B connected black · Ctrl+Shift+F9 blackout'
      : 'Wall B connected black · emergency key unavailable',
  )
}
function setSecond(mode) {
  if (mode !== 'Blackout' && roomLocks[1]) return audienceRecoveryPanel()
  const b = wallB
  if (!b.buffer) return
  if (mode === 'Hold' && b.mode !== 'Live')
    return toast('Select Live before Hold')
  if (mode === 'Live' && !releaseBlackout(b.header, b)) return
  if (b.header[9]) mode = 'Blackout'
  b.mode = mode
  b.last = null
  if (mode !== 'Live') b.header[3] = modes[mode] ?? 1
  refreshWallControls()
}
function renderWallB() {
  const b = wallB
  if (!b.buffer) return
  const h = b.header
  h[4]++
  h[7] = h[8] = 100
  if (h[9] && b.mode !== 'Blackout') setSecond('Blackout')
  if (b.mode !== 'Live' || h[0]) return
  try {
    const canvas = (b.canvas ??= surface(P.width, P.height))
    canvas.isWall = true
    if (canvas.width !== P.width || canvas.height !== P.height) {
      canvas.width = P.width
      canvas.height = P.height
      canvas.cached = null
    }
    drawWall(canvas, 1)
    if (b.mode !== 'Live' || staticDelivered(b, canvas.cached)) return
    b.pixels.set(
      canvas.getContext('2d').getImageData(0, 0, P.width, P.height).data,
    )
    h[1] = P.width
    h[2] = P.height
    b.last = canvas.cached
    b.sentAt = performance.now()
    h[10] = outputFrameId
    h[3] = 0
    h[0] = 1
  } catch {
    setSecond('Blackout')
    toast('Could not transfer Wall B frame')
  }
}

let mapping
function refreshWallControls() {
  if (!$('wallActions')) return
  const b = mapping.index === 1
  const mode = b ? wallB.mode : wallMode
  const device = info.screens.findIndex((s) => s.id === wallB.device)
  const free = info.screens.findIndex(
    (s) => s.id !== confidence.device && s.id !== selected,
  )
  const online = b ? wallB.buffer : wallWindow
  $('wallActions').innerHTML =
    '<div class="row"><strong>' +
    (online ? esc(mode) : 'Disconnected') +
    '</strong><span class="grow"></span>' +
    (!b
      ? btn('Output designer', 'outputs()')
      : wallB.buffer
        ? btn('Disconnect B', 'disconnectWallBConfirm()', 'danger')
        : native
          ? select(
              'Monitor',
              'wallBDevice',
              info.screens.length
                ? info.screens.map((s) => s.id)
                : ['No monitor'],
              Math.max(0, device, free),
            ) +
            btn(wallB.pending ? 'Connecting…' : 'Connect B', 'connectSecond()')
          : 'Windows app required') +
    '</div>' +
    (online
      ? '<div class="row">' +
        ['Live', 'Hold', 'Grid', 'Blackout']
          .map((k) =>
            btn(
              k,
              (b ? 'setSecond' : 'setMode') +
                "('" +
                k +
                "');refreshWallControls()",
              k === mode ? (k === 'Blackout' ? 'danger' : 'blue') : '',
            ),
          )
          .join('') +
        '</div>'
      : '')
}
async function disconnectWallBConfirm() {
  if (
    await askConfirm('Disconnect live Wall B output display?', {
      title: 'Disconnect Wall B',
      confirmText: 'Disconnect',
      danger: true,
    })
  )
    post('closeSecond')
}
function toggleSelectedCabinetBlank() {
  if (!mapping || mapping.selected < 0)
    return toast('Select a cabinet tile first')
  swapTile(mapping.selected, true)
}
function syncPinInputs() {
  if (!mapping) return
  for (let i = 0; i < 4; i++) {
    if ($('pinX' + i)) $('pinX' + i).value = Number(mapping.m.pins[i * 2]).toFixed(1)
    if ($('pinY' + i)) $('pinY' + i).value = Number(mapping.m.pins[i * 2 + 1]).toFixed(1)
  }
}
function mapPanel(index = 0, reset = false, preset = null) {
  const m = reset ? mapDefaults() : structuredClone(preset || P.maps[index])
  mapping = {
    index,
    m,
    route: index ? P.wallB : P.wall,
    selected: -1,
    updated: 0,
    dirty: true,
  }
  const numbers = (key, names, max, min = 0) =>
    names
      .map((name, i) =>
        field(
          name,
          key + i,
          m[key][i],
          'number',
          'min="' + min + '" max="' + max + '" step="any"',
        ),
      )
      .join('')
  modal(
    'LED mapper',
    '<div class="mapLayout"><div class="mapView"><div class="row">' +
      btn('Wall A', 'guardDirty(()=>mapPanel(0))', !index ? 'blue' : '') +
      btn('Wall B', 'guardDirty(()=>mapPanel(1))', index ? 'blue' : '') +
      '<span class="grow"></span><small id="mapSummary"></small></div>' +
      '<div class="pinBox"><canvas id="mapImage" width="800" height="450"></canvas><canvas id="mapPins" width="800" height="450"></canvas></div>' +
      '<small>Drag a corner or enter coordinates to align. Preview excludes final display calibration.</small>' +
      '<div class="mapPair pinCoords">' +
      ['TL', 'TR', 'BR', 'BL']
        .map(
          (lbl, i) =>
            field(lbl + ' X%', 'pinX' + i, Number(m.pins[i * 2]).toFixed(1), 'number', 'min="0" max="100" step="0.5"') +
            field(lbl + ' Y%', 'pinY' + i, Number(m.pins[i * 2 + 1]).toFixed(1), 'number', 'min="0" max="100" step="0.5"'),
        )
        .join('') +
      '</div>' +
      '<div class="row"><strong>Cabinet order</strong><span class="grow"></span>' +
      btn('Straight', 'wireMap(false)') +
      btn('Serpentine', 'wireMap(true)') +
      btn('Reverse', 'reverseMap()') +
      btn('Blank / restore selected', 'toggleSelectedCabinetBlank()') +
      '</div>' +
      '<div id="cabinetGrid"></div><small>Select two tiles to swap, or select a tile and click Blank / restore (or Shift-click).</small>' +
      layoutTools() +
      '<div id="wallActions"></div></div><div class="mapTools">' +
      check('Enable mapping', 'mapOn', m.enabled) +
      select(
        'Wall scene',
        'mapScene',
        ['Follow Program', ...P.scenes.map((s) => s.name)],
        mapping.route + 1,
      ) +
      '<div class="mapPair">' +
      field('Columns', 'mapCols', m.cols, 'number', 'min="1" max="24" onchange="readMap(event)"') +
      field('Rows', 'mapRows', m.rows, 'number', 'min="1" max="16" onchange="readMap(event)"') +
      '</div>' +
      '<h3>Canvas slice · %</h3><div class="mapPair">' +
      numbers('crop', ['Left', 'Top', 'Width', 'Height'], 100) +
      '</div>' +
      '<div class="row">' +
      btn('Full', 'sliceMap(0,100)') +
      btn('Left half', 'sliceMap(0,50)') +
      btn('Right half', 'sliceMap(50,50)') +
      '</div>' +
      select('Rotation', 'turn', ['0°', '90°', '180°', '270°'], m.rotate) +
      '<h3>Edge blend · %</h3><div class="mapPair">' +
      numbers('edge', ['Left', 'Top', 'Right', 'Bottom'], 50) +
      '</div>' +
      '<h3>Color correction</h3><div class="mapPair">' +
      numbers('rgb', ['Red', 'Green', 'Blue'], 150) +
      field('Gamma (1.00 neutral)', 'mapGamma', (m.gamma / 100).toFixed(2), 'number', 'min="0.50" max="2.50" step="0.05"') +
      field('Lift %', 'grade0', m.grade[0], 'number', 'min="-50" max="50"') +
      field('Contrast', 'grade1', m.grade[1], 'number', 'min="0" max="200"') +
      field('Saturation', 'grade2', m.grade[2], 'number', 'min="0" max="200"') +
      field('Warmth', 'grade3', m.grade[3], 'number', 'min="-50" max="50"') +
      '</div>' +
      '<div class="row">' +
      btn('Square corners', 'squarePins()') +
      btn('Reset draft', 'guardDirty(()=>mapPanel(' + index + ',true))') +
      '</div>' +
      '<div id="mapError" role="status"></div><button id="mapApply" class="blue" onclick="applyMap()">Apply to Wall ' +
      (index ? 'B' : 'A') +
      '</button></div></div>',
  )
  document.querySelector('.mapTools').oninput = readMap
  document.querySelector('.pinCoords').oninput = (e) => {
    const id = e.target.id
    if (!/^pin[XY][0-3]$/.test(id)) return
    const idx = +id.slice(-1) * 2 + (id[3] === 'Y' ? 1 : 0)
    const val = Math.max(0, Math.min(100, Number(e.target.value)))
    if (!Number.isFinite(val)) return
    const old = mapping.m.pins.slice()
    mapping.m.pins[idx] = val
    if (!validMap(mapping.m)) mapping.m.pins = old
    changeMap()
  }
  const pins = $('mapPins')
  const pointer = (e) => {
    const box = pins.getBoundingClientRect()
    return [
      ((e.clientX - box.left) * 100) / box.width,
      ((e.clientY - box.top) * 100) / box.height,
    ]
  }
  let dragging = -1
  pins.onpointerdown = (e) => {
    const [x, y] = pointer(e)
    dragging = -1
    for (let i = 0; i < 8; i += 2)
      if (Math.hypot(x - m.pins[i], y - m.pins[i + 1]) < 7) dragging = i
    if (dragging >= 0) pins.setPointerCapture(e.pointerId)
  }
  pins.onpointermove = (e) => {
    if (dragging < 0) return
    const next = pointer(e).map((v) =>
      Math.min(100, Math.max(0, Math.round(v * 10) / 10)),
    )
    const old = m.pins.slice()
    m.pins.splice(dragging, 2, ...next)
    if (!validMap(m)) m.pins = old
    syncPinInputs()
    changeMap()
  }
  pins.onlostpointercapture =
    pins.onpointerup =
    pins.onpointercancel =
      () => {
        dragging = -1
      }
  refreshWallControls()
  cabinetGrid()
  renderMapPreview()
}
function cabinetGrid() {
  const { m, selected } = mapping
  $('cabinetGrid').style.gridTemplateColumns =
    'repeat(' + m.cols + ',minmax(24px,1fr))'
  $('cabinetGrid').innerHTML = m.order
    .map(
      (n, i) =>
        '<button class="' +
        (selected === i ? 'blue' : n < 0 ? 'disabledTile' : '') +
        '" aria-pressed="' +
        (selected === i) +
        '" onclick="swapTile(' +
        i +
        ',event.shiftKey)" aria-label="Cabinet ' +
        (i + 1) +
        ' · ' +
        (n < 0 ? 'Blank' : 'Tile ' + (n + 1)) +
        '">' +
        (n < 0 ? '×' : n + 1) +
        '</button>',
    )
    .join('')
}
function changeMap(enable = false) {
  if (enable) $('mapOn').checked = mapping.m.enabled = true
  mapping.dirty = true
  setDirty()
  $('mapImage').cached = null
  $('mapError').textContent = 'Preview only · apply to send changes'
}
function wireMap(snake) {
  const m = mapping.m
  m.order = Array.from({ length: m.cols * m.rows }, (_, i) =>
    snake && Math.floor(i / m.cols) % 2 ? i + m.cols - 1 - 2 * (i % m.cols) : i,
  )
  mapping.selected = -1
  cabinetGrid()
  changeMap()
}
function reverseMap() {
  mapping.m.order.reverse()
  mapping.selected = -1
  cabinetGrid()
  changeMap()
}
function swapTile(i, blank) {
  const { m, selected } = mapping
  if (blank) {
    m.order[i] =
      m.order[i] < 0
        ? (Array.from({ length: m.order.length }, (_, j) => j).find(
            (n) => !m.order.includes(n),
          ) ?? i)
        : -1
  } else if (selected < 0) {
    mapping.selected = i
    cabinetGrid()
    return
  } else [m.order[selected], m.order[i]] = [m.order[i], m.order[selected]]
  mapping.selected = -1
  cabinetGrid()
  changeMap()
}
function squarePins() {
  mapping.m.pins = mapDefaults().pins
  syncPinInputs()
  changeMap()
}
function sliceMap(x, w) {
  ;[x, 0, w, 100].forEach((v, i) => ($('crop' + i).value = v))
  $('mapOn').checked = true
  readMap()
}
function readMap(event) {
  const { m } = mapping
  const num = (id) => ($(id).value === '' ? NaN : Number($(id).value))
  const cols = num('mapCols'),
    rows = num('mapRows')
  if (
    event?.type === 'change' &&
    Number.isInteger(cols) &&
    Number.isInteger(rows) &&
    cols >= 1 &&
    cols <= 24 &&
    rows >= 1 &&
    rows <= 16 &&
    (cols !== m.cols || rows !== m.rows)
  ) {
    Object.assign(m, { cols, rows })
    wireMap(false)
  }
  for (const key of ['crop', 'rgb', 'edge', 'grade'])
    m[key] = m[key].map((_, i) => num(key + i))
  m.rotate = num('turn')
  m.gamma = Math.round(num('mapGamma') * 100)
  mapping.route = num('mapScene') - 1
  m.enabled = $('mapOn').checked
  changeMap(false)
  mapping.invalid = !validMap(m) || (event?.type === 'change' && (m.cols !== cols || m.rows !== rows))
  if (mapping.invalid)
    $('mapError').textContent = 'Check values and keep the slice within 100%.'
}
function renderMapPreview() {
  const canvas = $('mapImage')
  if (!canvas || !$('panel').open || mapping.invalid) return
  const { m, route } = mapping
  const now = performance.now()
  if (!mapping.dirty && now - mapping.updated < 125) return
  mapping.updated = now
  mapping.dirty = false
  try {
    compositeWall(canvas, route, m, mapping.index)
  } catch {
    mapping.failed = true
    $('mapError').textContent = 'Mapping unavailable · check WebGL 2'
    return
  }
  mapping.failed = false
  $('mapSummary').textContent =
    P.width + ' × ' + P.height + ' · ' + m.cols + ' × ' + m.rows + ' cabinets'
  const c = $('mapPins').getContext('2d')
  c.clearRect(0, 0, 800, 450)
  const mat = pinMatrix(m.enabled ? m.pins : mapDefaults().pins)
  function point(u, v) {
    const f = mat[2] * u + mat[5] * v + 1
    return [
      (800 * (mat[0] * u + mat[3] * v + mat[6])) / f,
      (450 * (mat[1] * u + mat[4] * v + mat[7])) / f,
    ]
  }
  c.lineWidth = 2
  c.strokeStyle = '#ffffff88'
  for (const [n, vertical] of [
    [m.cols, true],
    [m.rows, false],
  ]) {
    for (let i = 0; i <= n; i++) {
      c.beginPath()
      c.moveTo(...(vertical ? point(i / n, 0) : point(0, i / n)))
      c.lineTo(...(vertical ? point(i / n, 1) : point(1, i / n)))
      c.stroke()
    }
  }
  c.fillStyle = '#3884ff'
  c.strokeStyle = 'white'
  for (const [u, v] of [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ]) {
    c.beginPath()
    c.arc(...point(u, v), 14, 0, Math.PI * 2)
    c.fill()
    c.stroke()
  }
}
function applyMap() {
  readMap()
  renderMapPreview()
  const { m, index, route, invalid, failed } = mapping
  if (invalid || failed || !validMap(m)) return
  if (route >= 0 && !canTake(route)) return
  P.maps[index] = structuredClone(m)
  P[index ? 'wallB' : 'wall'] = route
  revision++
  syncAudio()
  save()
  routes()
  $('mapError').textContent = 'Applied to Wall ' + (index ? 'B' : 'A')
}
