'use strict'

// The show stores the design and its bindings. Imported rows stay in memory.
const titleLooks = [
  ['Classic','#102044','#4935ae','#69e0ff','#ffffff',0],
  ['Editorial','#fffbef','#fffaf2','#e54b35','#141b2a',2],
  ['Signal','#081c29','#133c4b','#45ead1','#ffffff',0],
  ['Marquee','#241539','#572846','#ffbe78','#ffffff',1],
]
let titleData = [], titleCursor = []
function resetTitleData() {
  titleData = []
  titleCursor = []
}
function chooseLook(index) {
  const [,from,to,accent,ink,font] = titleLooks[index]
  Object.assign(currentGraphic(), {layout:index,from,to,accent,ink,font,
    motion:index ? 5 : 2,exit:index ? 3 : 1})
  const name = $('gfxName').value
  graphicsDesk()
  $('gfxName').value = name
  gfxDemoStart = performance.now()
}
function titleGallery() {
  return '<div id="lookGallery">' + titleLooks.map(([name],i) =>
    '<button aria-pressed="' + (currentGraphic().layout===i) +
    '" onclick="chooseLook(' + i + ')"><canvas width="320" height="84"></canvas>' +
    name + '</button>').join('') + '</div>'
}
function paintGallery() {
  document.querySelectorAll('#lookGallery canvas').forEach((cv,i)=>{
    const [,from,to,accent,ink,font] = titleLooks[i]
    const c = cv.getContext('2d')
    c.clearRect(0, 0, cv.width, cv.height)
    const g = graphicSettings({layout:i,from,to,accent,ink,font,title:'Maya Chen',sub:'Studio guest',
      width:100,x:0,y:0,motion:0})
    c.save()
    c.scale(0.86, 0.86)
    paintGraphic(c,{...g,start:0},372,420,1000)
    c.restore()
  })
}
function titleDataControls() {
  return '<div class="gfxActions" id="dataBar">' +
    '<input type="file" hidden id="titleFile" accept=".csv,.json" onchange="loadTitleRows(this)">' +
    '<button onclick="$(\'titleFile\').click()">Import data</button>' +
    '<select aria-label="Title data row" id="titleRow" onchange="titleCursor[gfxKey()]=+this.value;refreshBindings()"></select>' +
    '<button id="bindRow" onclick="bindTitleRow()">Use row</button>' +
    '<button title="Data format" onclick="$(\'dataHelp\').hidden=!$(\'dataHelp\').hidden">?</button></div>' +
    '<p id="dataHelp" hidden>CSV uses title,subtitle. JSON accepts an array of objects with text or number fields. Use {{field}} in either line, {{scene}} for the Program scene and {{clock}} for local time. Import replaces the session table for all drafts. Take freezes the row and scene.</p>' +
    '<small id="dataState" role="status"></small>'
}
function populateTitleRows() {
  const select = $('titleRow')
  if (!select) return
  select.replaceChildren(...titleData.map((row,i) =>
    new Option((i+1)+' · '+String(row.title ?? Object.values(row)[0]).slice(0,48),i)))
  if (!titleData.length) select.add(new Option('CSV or JSON',0))
  select.value = String(titleCursor[gfxKey()] || 0)
  select.disabled = $('bindRow').disabled = !titleData.length
  refreshBindings()
}
async function loadTitleRows(input) {
  const file = input.files[0]
  if (!file) return
  input.value = ''
  try {
    if (file.size > 524288) throw Error()
    const rows = /\.csv$/i.test(file.name)
      ? (await readTitles(file)).map(([title,subtitle=''])=>({title,subtitle}))
      : JSON.parse(await file.text())
    if (!Array.isArray(rows) || !rows.length || rows.length>2000 ||
        !rows.every(row=>row && typeof row==='object' && !Array.isArray(row) &&
          Object.keys(row).length && Object.keys(row).length<=24 &&
          Object.entries(row).every(([k,v])=>/^[A-Za-z_]\w{0,31}$/.test(k) &&
            !['clock','scene'].includes(k) && (Number.isFinite(v) || typeof v==='string')))) throw Error()
    if (input !== $('titleFile')) return
    titleData = rows
    titleCursor = []
    populateTitleRows()
  } catch { toast('Use CSV or JSON with 1–2000 rows up to 512 KB') }
}
function bindTitleRow() {
  const row = titleData[titleCursor[gfxKey()] || 0]
  if (!row) return
  const keys = Object.keys(row)
  const first = keys.includes('title') ? 'title' : keys[0]
  const second = keys.includes('subtitle') && first!=='subtitle' ? 'subtitle' : keys.find(k=>k!==first)
  const g = currentGraphic()
  $('gfx_title').value = g.title = '{{'+first+'}}'
  if (!g.type) $('gfx_sub').value = g.sub = second ? '{{'+second+'}}' : ''
  refreshBindings()
}
function resolveTitle(g) {
  if (g.type===2) return g
  const row = titleData[titleCursor[gfxKey()] || 0]
  const missing = new Set()
  const expand = (text,max) => text.replace(/\{\{([^{}]*)\}\}/g,(_,key)=>{
    if (key==='clock') return '\u0000'
    const value = key==='scene' ? P.scenes[P.program]?.name :
      row && Object.hasOwn(row,key) ? row[key] : undefined
    if (value == null) missing.add(key)
    return String(value ?? '…').replace(/\p{Cc}/gu,' ').slice(0,max)
  }).slice(0,max)
  const title = expand(g.title,g.type ? 600 : 100)
  const sub = g.type ? '' : expand(g.sub,120)
  return {...g,title,sub,missing:[...missing],clock:(title+sub).includes('\u0000')}
}
function refreshBindings() {
  if (!$('dataState')) return
  const g = resolveTitle(currentGraphic())
  $('dataState').textContent = g.missing.length ? 'Missing fields · '+g.missing.join(', ') :
    titleData.length ? 'Available fields · '+Object.keys(titleData[titleCursor[gfxKey()]||0]).join(', ') :
    'Insert {{clock}} or {{scene}} · Import rows for custom fields'
}
