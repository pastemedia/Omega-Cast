'use strict'

let presentation
function resetPresentation() {
  stopSlideClock()
  presentation = { index: 0, live: null, remote: false, verses: [] }
  $('presentTools').classList.remove('danger')
}
const slideKinds = ['Lyrics', 'Scripture', 'Slide']
function validService(list) {
  return (
    Array.isArray(list) &&
    list.length <= 500 &&
    list.every(
      (s) =>
        slideKinds.includes(s?.kind) &&
        validSlideDesign(s.design) &&
        typeof s.title === 'string' &&
        s.title.length <= 120 &&
        typeof s.note === 'string' &&
        s.note.length <= 240 &&
        typeof s.text === 'string' &&
        s.text.trim() &&
        s.text.length <= 600 &&
        s.text.split('\n').length <= 10,
    )
  )
}
function service() {
  return P.service || []
}
function changeService(list, index) {
  if (!validService(list))
    return toast('Use up to 500 cues with 600 characters and ten lines per cue')
  stopSlideClock()
  P.service = list
  presentation.index = Math.max(0, Math.min(index, list.length - 1))
  save()
  presentPanel()
}
function filterCues() {
  const term = $('cueSearch').value.toLocaleLowerCase().trim()
  const list = service()
  let count = 0
  document.querySelectorAll('.serviceList button').forEach((button,i) => {
    const q = list[i]
    button.hidden = ![q.title,q.kind,q.text,q.note,String(i+1)].some(v=>v.toLocaleLowerCase().includes(term))
    if (!button.hidden) count++
  })
  $('cueEmpty').hidden = count > 0 || !list.length
  $('cueMatches').textContent = count + ' / ' + list.length
}
function browseCue(delta) {
  const matches = [...document.querySelectorAll('.serviceList button')]
  const index = delta > 0
    ? matches.findIndex((b,i)=>i>presentation.index && !b.hidden)
    : matches.findLastIndex((b,i)=>i<presentation.index && !b.hidden)
  if (index < 0) return toast('No more matching cues')
  if (presentation.timer && presentation.pausedAt == null) pauseSlides()
  presentPanel(index)
}
function locateLiveCue() {
  const i = service().indexOf(presentation.live?.source)
  if (i < 0) return toast('No live cue in this playlist')
  $('cueSearch').value = ''
  presentPanel(i)
}
function presentPanel(index = presentation.index) {
  const search = $('cueSearch')?.value || ''
  const list = service(),
    s = list[index]
  presentation.index = index
  const active = presentation.live
  modal(
    'Presentation · Service playlist',
    row(
      btn(icon('plus') + 'Add text', 'editSlide()'),
      btn('Scripture', 'versePanel()'),
      btn('PowerPoint', "$('pptFile').click()"),
      btn('PDF text', "$('pdfText').click()"),
      '<input hidden id="pdfText" type="file" accept=".pdf" onchange="readService(this.files[0],true,this)">',
      btn('Load playlist', "$('listFile').click()"),
      btn('Export', 'exportService()'),
      '<input hidden id="pptFile" type="file" accept=".pptx" onchange="readService(this.files[0],true,this)"><input hidden id="listFile" type="file" accept=".json" onchange="readService(this.files[0],false,this)">',
    ) +
      '<div class="serviceDesk"><div><input type="search" id="cueSearch" aria-label="Search playlist" placeholder="Find title, lyrics, notes or cue number" oninput="filterCues()">' +
      '<div id="cueBrowse"><small id="cueMatches"></small>' +
      btn('Preview ‹','browseCue(-1)') + btn('Preview ›','browseCue(1)') +
      btn('Find live','locateLiveCue()') + '</div><div class="serviceList">' +
      (list
        .map((q, i) =>
          btn(
            '<small>' +
              (i + 1) +
              '　' +
              esc(q.title || q.kind) +
              '</small>' +
              esc(q.text.slice(0, 76)),
            'presentPanel(' + i + ')',
            (i === index ? 'blue ' : '') + (active?.source === q ? 'air' : ''),
          ),
        )
        .join('') ||
        '<p>Add lyrics, a reading or PowerPoint text to begin. Blank lines separate cues.</p>') +
      '</div><div id="cueEmpty" hidden>No matching cues</div></div><div class="serviceMonitor"><strong>Preview · ' +
      (s ? esc(s.title || s.kind) : 'No cue') +
      '</strong><canvas id="slidePreview" width="960" height="540"></canvas>' +
      (s
        ? row(
            btn('Design', 'designSlide()'),
            btn('Edit', 'editSlide(true)'),
            btn('Move up', 'moveSlide(-1)'),
            btn('Move down', 'moveSlide(1)'),
            btn('Remove', 'removeSlide()'),
          )
        : '') +
      '<p id="slideStatus"></p>' +
      row(
        btn('Take prev', 'stepSlide(-1)'),
        btn('Take to Program', 'takeSlide(presentation.index)', 'blue'),
        btn('Take next', 'stepSlide(1)'),
        btn('Clear', 'clearSlide()', 'danger'),
      ) +
      '<div class="row"><button id="autoSlide" onclick="playTimed()">' +
      (presentation.timer ? 'Stop timed' : 'Play timed') +
      '</button><button id="pauseSlides" onclick="pauseSlides()" hidden>Pause timer</button></div>' +
      check('Clicker previews only', 'previewClicker', presentation.previewOnly).replace(
        '<input', '<input onchange="presentation.previewOnly=this.checked"',
      ) +
      check(
        'Arm clicker · Page Up / Page Down',
        'clicker',
        presentation.remote,
      ).replace(
        '<input',
        '<input onchange="presentation.remote=this.checked"',
      ) +
      '</div></div><p>Take displays text over Program and its following outputs. Play timed takes Preview immediately. A zero-second cue holds. Preview navigation pauses timed slides. PowerPoint and PDF import editable text. For original layouts, export to PDF and import as media.</p>',
  )
  $('cueSearch').value = search
  filterCues()
  slideClockControls()
  const c = $('slidePreview').getContext('2d')
  if (s) {
    paint(c, P.scenes[P.program], 960, 540)
    paintSlide(c, 960, 540, s)
  } else {
    c.fillStyle = '#0d1320'
    c.fillRect(0, 0, 960, 540)
    c.fillStyle = '#9aa8c4'
    c.font = '24px "Segoe UI", sans-serif'
    c.textAlign = 'center'
    c.fillText('No cue selected', 480, 270)
  }
  $('slideStatus').textContent = active
    ? 'Live · ' +
      (active.title || active.kind) +
      ' · ' +
      active.text.slice(0, 46)
    : 'Off air'
  document
    .querySelector('.serviceList .blue')
    ?.scrollIntoView({ block: 'nearest' })
}
function editSlide(edit = false) {
  stopSlideClock()
  const s = edit ? service()[presentation.index] : null
  modal(
    edit ? 'Edit cue' : 'Add text',
    select(
      'Style',
      'slideKind',
      slideKinds,
      s ? slideKinds.indexOf(s.kind) : 0,
      'onchange="setDirty()"',
    ) +
      field(
        'Title or reference',
        'slideTitle',
        s?.title || '',
        'text',
        'maxlength="120" oninput="setDirty()"',
      ) +
      '<div class="serviceEditor"><textarea id="slideText" rows="7" placeholder="Paste lyrics or reading. Separate cues with a blank line." oninput="setDirty()">' +
      esc(s?.text) +
      '</textarea></div>' +
      field(
        'Private stage note',
        'slideNote',
        s?.note || '',
        'text',
        'maxlength="240" oninput="setDirty()"',
      ) +
      '<div class="modalFooter row">' +
      btn('Cancel', 'presentPanel()') +
      btn(
        edit ? 'Save cue' : 'Add to playlist',
        'storeSlides(' + edit + ')',
        'blue',
      ) +
      '</div>',
  )
}
function storeSlides(edit) {
  const parts = $('slideText')
    .value.trim()
    .split(/\n\s*\n/)
    .map((text) => ({
      text,
      title: $('slideTitle').value.trim(),
      kind: slideKinds[+$('slideKind').value],
      note: $('slideNote').value,
    }))
  const list = service().slice(),
    i = edit ? presentation.index : list.length
  if (!parts[0].text) return toast('Enter cue text')
  const prev = edit ? list[i] : null
  if (edit) for (const part of parts) part.design = prev.design
  list.splice(i, edit ? 1 : 0, ...parts)
  if (edit && presentation.live?.source === prev) {
    presentation.live = { ...presentation.live, ...parts[0], source: parts[0] }
    revision++
  }
  changeService(list, i)
}
function moveSlide(delta) {
  const list = service().slice(),
    i = presentation.index
  if (!list[i + delta]) return
  list.splice(i + delta, 0, ...list.splice(i, 1))
  changeService(list, i + delta)
}
async function removeSlide() {
  const list = service().slice()
  if (
    !(await askConfirm('Remove the preview cue from the playlist?', {
      title: 'Remove cue',
      confirmText: 'Remove',
      danger: true,
    }))
  )
    return
  list.splice(presentation.index, 1)
  changeService(list, presentation.index)
}
function exportService() {
  if (!service().length) return toast('Add a cue first')
  download(
    new Blob([JSON.stringify(service())], { type: 'application/json' }),
    'Service.playlist.json',
  )
}
function takeSlide(i) {
  stopSlideClock()
  const source = service()[i]
  if (!source) return toast('No cue in that direction')
  presentation.index = i
  presentation.live = { ...source, source, started: performance.now() }
  $('presentTools').classList.add('danger')
  revision++
  if ($('slidePreview')) presentPanel(i)
}
function clearSlide() {
  const wasRemote = presentation.remote
  stopSlideClock()
  presentation.live = null
  presentation.remote = false
  $('presentTools').classList.remove('danger')
  revision++
  if ($('slidePreview')) presentPanel()
  toast(wasRemote ? 'Slide cleared · clicker disarmed' : 'Slide cleared')
}
function stepSlide(delta) {
  stopSlideClock()
  const live = presentation.live
  const i = service().indexOf(live?.source)
  if (live && i < 0) return toast('Live cue changed. Take a cue to resume.')
  takeSlide(live ? i + delta : presentation.index)
}
window.addEventListener('keydown', (e) => {
  if (
    !presentation.remote ||
    !['PageUp', 'PageDown'].includes(e.key) ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.target.closest?.(
      'input:not([type=checkbox]),textarea,select,[contenteditable]',
    ) ||
    ($('panel').open && !$('slidePreview'))
  )
    return
  e.preventDefault()
  if (e.repeat) return
  const delta = e.key === 'PageDown' ? 1 : -1
  if (!presentation.previewOnly) return stepSlide(delta)
  const index = presentation.index + delta
  if (!service()[index]) return toast('No cue in that direction')
  if (presentation.timer && presentation.pausedAt == null) pauseSlides()
  presentation.index = index
  if ($('panel').open) presentPanel(index)
  else toast('Preview · ' + (index + 1) + ' · ' + (service()[index].title || service()[index].kind))
})
function versePanel() {
  modal(
    'Scripture library',
    '<p>Use a UTF-8 file with one verse per line. Separate each reference and verse with a tab. The library stays in this session. Added readings are saved in the playlist.</p><input id="verseFile" type="file" accept=".tsv,.txt" onchange="readVerses(this.files[0])">' +
      field(
        'Find reference or text',
        'verseSearch',
        '',
        'search',
        'oninput="verseResults()"',
      ) +
      field(
        'Consecutive verses to add',
        'verseCount',
        1,
        'number',
        'min="1" max="50"',
      ) +
      '<div class="serviceList" id="verseResults"></div>' +
      btn('Back', 'presentPanel()'),
  )
  verseResults()
}
async function readVerses(file) {
  const state = presentation
  try {
    if (!file || file.size > 12000000) throw Error()
    const rows = (await file.text())
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((line) => {
        const [title, text] = line.split('\t')
        if (
          !title?.trim() ||
          !text?.trim() ||
          title.length > 120 ||
          text.length > 600
        )
          throw Error()
        return { title, text, kind: 'Scripture', note: '' }
      })
    if (!rows.length || rows.length > 50000) throw Error()
    if (state !== presentation) return
    state.verses = rows
    if ($('verseResults')) verseResults()
  } catch {
    toast('Use a tab-separated reference and verse on every line')
  }
}
function addReading(i) {
  const n = $('verseCount').valueAsNumber
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    n > 50 ||
    i + n > presentation.verses.length
  )
    return toast('Choose 1–50 available verses')
  changeService(
    [
      ...service(),
      ...presentation.verses.slice(i, i + n).map((v) => ({ ...v })),
    ],
    service().length,
  )
}
function verseResults() {
  const query = $('verseSearch').value.trim().toLowerCase()
  let html = '',
    count = 0
  for (const [i, v] of presentation.verses.entries()) {
    if (!(v.title + ' ' + v.text).toLowerCase().includes(query)) continue
    html += btn(
      '<small>+ ' + esc(v.title) + '</small>' + esc(v.text),
      'addReading(' + i + ')',
    )
    if (++count === 60) break
  }
  $('verseResults').innerHTML = html || '<p>No matching verses</p>'
}

// Reflow each block independently for landscape, portrait and confidence screens.
function fitBlock(c, text, x, y, w, h, size, color, theme) {
  c.save()
  c.textAlign = slideAlignments[theme?.align ?? 0]
  c.textBaseline = 'middle'
  c.fillStyle = color
  const cache = (presentation.layouts ??= new Map())
  const key = JSON.stringify([text, w, h, size, theme?.font])
  const cached = cache.get(key)
  let lines
  if (cached) {
    lines = cached.lines
    size = cached.size
    c.font = cached.font
  } else {
    for (;;) {
      c.font =
        '600 ' + size + 'px "' + slideFonts[theme?.font ?? 0] + '",sans-serif'
      lines = []
      for (const paragraph of text.split('\n')) {
        let line = ''
        for (const word of paragraph.split(/\s+/)) {
          const candidate = line ? line + ' ' + word : word
          if (c.measureText(candidate).width <= w) {
            line = candidate
            continue
          }
          if (line) lines.push(line)
          line = ''
          for (const ch of word) {
            if (line && c.measureText(line + ch).width > w) {
              lines.push(line)
              line = ''
            }
            line += ch
          }
        }
        lines.push(line)
      }
      if (lines.length * size * 1.22 <= h || size < 2) break
      size *= 0.9
    }
    if (cache.size >= 96) cache.delete(cache.keys().next().value)
    cache.set(key, { lines, size, font: c.font })
  }
  const step = Math.min(size * 1.22, h / lines.length)
  lines.forEach((line, i) =>
    c.fillText(
      line,
      x + w * [0.5, 0, 1][theme?.align ?? 0],
      y + h / 2 + (i - (lines.length - 1) / 2) * step,
      w,
    ),
  )
  c.restore()
}
function paintSlide(c, w, h, s, target = 'broadcast') {
  c.save()
  const t = s.design?.[target] ?? defaultTheme(s),
    lyric = s.kind === 'Lyrics'
  const top = [0, 0.37, 0.56][t.placement]
  c.save()
  c.globalAlpha *= t.opacity / 100
  c.fillStyle = t.background
  c.fillRect(0, h * top, w, h * (1 - top))
  c.restore()
  const u = Math.min(w / 16, h / 9)
  if (!lyric && s.title)
    fitBlock(
      c,
      s.title,
      w * 0.06,
      h * (top + 0.04),
      w * 0.88,
      h * 0.1,
      0.54 * u,
      s.design ? t.ink : '#90caff',
      t,
    )
  const start = top + (!lyric && s.title ? 0.16 : 0.04)
  fitBlock(
    c,
    s.text,
    w * 0.065,
    h * start,
    w * 0.87,
    h * (0.95 - start),
    (u * t.size) / 100,
    t.ink,
    t,
  )
  c.restore()
}
function speakerView(c, message) {
  const live = presentation.live,
    i = service().indexOf(live.source),
    next = i < 0 ? null : service()[i + 1]
  c.fillStyle = '#080e1a'
  c.fillRect(0, 0, 1280, 720)
  const elapsed = Math.floor((performance.now() - live.started) / 1000)
  const autoRem = presentation.timer
    ? Math.max(0, Math.ceil((presentation.until - (presentation.pausedAt ?? performance.now())) / 1000))
    : 0
  fitBlock(
    c,
    (presentation.timer
      ? 'AUTO ' + autoRem + 's' + (presentation.pausedAt != null ? ' (PAUSED)' : '') + ' · '
      : 'NOW   ·   ') + (live.title || live.kind),
    40,
    15,
    840,
    60,
    31,
    '#63e7b4',
  )
  fitBlock(
    c,
    Math.floor(elapsed / 60) +
      ':' +
      String(elapsed % 60).padStart(2, '0') +
      '    ' +
      new Date().toTimeString().slice(0, 8),
    900,
    15,
    350,
    60,
    32,
    'white',
  )
  fitBlock(c, live.text, 50, 85, 1180, 235, 68, 'white')
  fitBlock(
    c,
    'NEXT   ·   ' + (next?.title || next?.kind || '—'),
    50,
    340,
    1180,
    45,
    28,
    '#8bbaff',
  )
  const later = i < 0 ? null : service()[i + 2]
  fitBlock(
    c,
    next?.text || '—',
    50,
    390,
    1180,
    later ? 100 : 155,
    48,
    '#c2d6f6',
  )
  if (later)
    fitBlock(
      c,
      'THEN   ·   ' + (later.title || later.kind) + '   ·   ' + later.text,
      50,
      495,
      1180,
      50,
      26,
      '#94a7c8',
    )
  fitBlock(c, live.note, 50, 550, 1180, 75, 32, '#ffcf77')
  fitBlock(c, message || '', 50, 635, 1180, 65, 38, '#ff918d')
}

// Only parse the slide order, internal relationships and slide text.
// Do not evaluate embedded objects, external links or PowerPoint macros.
async function pptSlides(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  let budget = 12 * 1024 * 1024
  async function xml(path) {
    const entry = zip.file(path)
    if (!entry) throw Error()
    const raw = await new Promise((resolve, reject) => {
      const chunks = []
      let total = 0
      entry
        .internalStream('uint8array')
        .on('data', function (chunk) {
          total += chunk.length
          budget -= chunk.length
          if (total > 2000000 || budget < 0) {
            this.pause()
            reject(Error())
            return
          }
          chunks.push(chunk)
        })
        .on('error', reject)
        .on('end', () => resolve(new Blob(chunks).text()))
        .resume()
    })
    if (/<!DOCTYPE/i.test(raw)) throw Error()
    const doc = new DOMParser().parseFromString(raw, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error()
    return doc
  }
  const elements = (node, name) =>
    Array.from(node.getElementsByTagNameNS('*', name))
  const rels = await xml('ppt/_rels/presentation.xml.rels')
  const paths = new Map(
    elements(rels, 'Relationship')
      .filter((r) => r.getAttribute('TargetMode') !== 'External')
      .map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]),
  )
  const root = await xml('ppt/presentation.xml')
  const order = elements(elements(root, 'sldIdLst')[0], 'sldId')
  if (order.length > 500) throw Error()
  const slides = []
  for (const id of order) {
    const path = paths.get(
      Array.from(id.attributes).find(
        (a) => a.localName === 'id' && a.namespaceURI,
      )?.value,
    )
    if (!/^(?:\/ppt\/)?slides\/slide\d+\.xml$/.test(path)) throw Error()
    const doc = await xml('ppt/' + path.replace(/^\/ppt\//, ''))
    if (['0', 'false'].includes(doc.documentElement.getAttribute('show')))
      continue
    const paragraphs = elements(doc, 'p')
      .map((p) =>
        elements(p, 't')
          .map((t) => t.textContent)
          .join('')
          .trim(),
      )
      .filter(Boolean)
    if (!paragraphs.length) continue
    const title =
      paragraphs.length > 1 && paragraphs[0].length <= 120
        ? paragraphs.shift()
        : ''
    let note = ''
    const relPath = 'ppt/slides/_rels/' + path.split('/').pop() + '.rels'
    if (zip.file(relPath)) {
      const target = elements(await xml(relPath), 'Relationship')
        .find(
          (r) =>
            r.getAttribute('TargetMode') !== 'External' &&
            r.getAttribute('Type')?.endsWith('/notesSlide'),
        )
        ?.getAttribute('Target')
      if (/^(?:\.\.\/|\/ppt\/)notesSlides\/notesSlide\d+\.xml$/.test(target)) {
        const notes = await xml('ppt/notesSlides/' + target.split('/').pop())
        note = elements(notes, 'sp')
          .filter(
            (sp) => elements(sp, 'ph')[0]?.getAttribute('type') === 'body',
          )
          .flatMap((sp) => elements(sp, 't').map((t) => t.textContent))
          .join(' ')
          .trim()
          .slice(0, 240)
      }
    }
    slides.push(...deckCues(paragraphs, title, note))
    if (slides.length > 500) throw Error()
  }
  return slides
}
async function readService(file, ppt, inputEl) {
  const state = presentation
  if (!file) return
  try {
    if (file.size > (ppt ? 64000000 : 3000000)) throw Error()
    const rows = ppt
      ? await (/\.pdf$/i.test(file.name)
          ? pdfTextSlides(file)
          : pptSlides(file))
      : JSON.parse(await file.text())
    if (!validService(rows) || !rows.length) throw Error()
    if (state !== presentation || !$('slidePreview')) return
    changeService(
      [
        ...service(),
        ...rows.map(({ title, text, note, kind, design }) => ({
          title,
          text,
          note,
          kind,
          design,
        })),
      ],
      service().length,
    )
  } catch {
    toast('No import. Check the file, slide text and cue size limits.')
  } finally {
    if (inputEl) inputEl.value = ''
  }
}
