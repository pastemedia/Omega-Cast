'use strict'

// Portable shows contain a bounded manifest followed by uncompressed originals.
// Verify in chunks so importing long videos does not require one huge ArrayBuffer.
// File slices can keep pointing to removable storage even inside IndexedDB.
// Materialize independent Blob chunks while checking the package.
async function mediaHashes(file, copies) {
  const hashes = []
  const chunk = 4 * 1024 * 1024
  for (let start = 0; start < file.size; start += chunk) {
    const bytes = await file.slice(start, start + chunk).arrayBuffer()
    if (copies) copies.push(new Blob([bytes]))
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    hashes.push(btoa(String.fromCharCode(...new Uint8Array(digest))))
  }
  return hashes
}
const packLimit = 16 * 1024 * 1024
async function buildPack(show) {
  const entries = [],
    parts = []
  for (const [index, source] of show.sources.entries()) {
    if (!source.key) continue
    const file = await blob(source.key)
    if (!file?.size) throw Error('Relink ' + source.name + ' before exporting')
    entries.push({
      index,
      type: file.type,
      size: file.size,
      hashes: await mediaHashes(file),
    })
    parts.push(file)
  }
  const manifest = new Blob([JSON.stringify({ show, entries })])
  if (manifest.size > packLimit) throw Error('Project metadata exceeds 16 MiB')
  return new Blob(
    ['OCP1', String(manifest.size).padStart(8, '0'), manifest, ...parts],
    { type: 'application/octet-stream' },
  )
}
async function packShow() {
  try {
    const show = structuredClone(P)
    toast('Collecting original media…')
    download(await buildPack(show), show.name + '.ocpack')
    toast('Portable show prepared')
  } catch (e) {
    toast(e.message)
  }
}
async function readPack(file) {
  const header = await file.slice(0, 12).text()
  const length = Number(header.slice(4))
  if (!/^OCP1\d{8}$/.test(header) || length > packLimit)
    throw Error('Invalid package header')
  let offset = 12 + length
  const { show, entries } = JSON.parse(await file.slice(12, offset).text())
  if (!valid(show) || !Array.isArray(entries)) throw Error('Invalid show')
  const originals = []
  let n = 0
  for (const [i, s] of show.sources.entries()) {
    if (!s.key) continue
    const e = entries[n++]
    if (
      e?.index !== i ||
      !Number.isSafeInteger(e.size) ||
      e.size <= 0 ||
      offset + e.size > file.size ||
      !/^(video|audio|image)\/[\w.+-]+$/.test(e.type)
    )
      throw Error('Invalid media entry')
    const part = file.slice(offset, offset + e.size, e.type)
    offset += e.size
    const copies = []
    if (
      JSON.stringify(await mediaHashes(part, copies)) !==
      JSON.stringify(e.hashes)
    )
      throw Error('Damaged media: ' + s.name)
    s.key = crypto.randomUUID()
    originals.push([s.key, new File(copies, s.name, { type: e.type })])
  }
  if (offset !== file.size || n !== entries.length)
    throw Error('Incomplete or unexpected package contents')
  return { show, originals }
}
async function unpackShow(file) {
  try {
    const current = P
    toast('Checking package…')
    const { show, originals } = await readPack(file)
    if (
      current !== P ||
      !(await askConfirm(
        'Replace this show with ' +
          show.name +
          ' and cache ' +
          originals.length +
          ' files?',
        { title: 'Open portable show', confirmText: 'Replace show', danger: true },
      ))
    )
      return
    if (!(await database)) throw Error('Media cache unavailable')
    await new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readwrite')
      tx.oncomplete = resolve
      tx.onabort = () =>
        reject(Error('Could not cache the package. Check available space.'))
      try {
        for (const [key, data] of originals)
          tx.objectStore('files').add(data, key)
      } catch (e) {
        tx.abort()
        reject(e)
      }
    })
    if (current === P) await load(show)
  } catch (e) {
    toast('Cannot open package. ' + e.message)
  }
}

function refreshShelf() {
  if ($('results') && $('mediaFilter')) filterMedia()
}
function library() {
  modal(
    'Media library',
    '<div class="shelfTools">' +
      field(
        'Search sources and scenes',
        'search',
        '',
        'search',
        'oninput="filterMedia()"',
      ) +
      select(
        'Show',
        'mediaFilter',
        ['All sources', 'Video', 'Image', 'Audio', 'Live', 'Missing', 'Unused'],
        0,
        'onchange="filterMedia()"',
      ) +
      btn('Import media', 'pick()', 'blue') +
      '</div><p id="libraryCount"></p><div id="results"></div>' +
      btn('Export portable show', 'packShow()'),
  )
  filterMedia()
}
async function removeUnusedSource(i) {
  const s = P.sources[i]
  if (!s) return
  const used = P.scenes.some(
    (scene) =>
      [scene.src, scene.bg, scene.pip].includes(i) ||
      [scene.src, scene.pip].some((index) => {
        const look = cameraLook(P.sources[index]?.look)
        return look?.key && look.backdrop === i
      }),
  )
  if (used) return toast('Remove scenes using this source first')
  if (
    !(await askConfirm(
      'Remove “' + s.name + '” from this show and delete its cached copy?',
      { title: 'Remove source', confirmText: 'Remove', danger: true },
    ))
  )
    return
  const m = media[i]
  m?.pause?.()
  m?.node?.disconnect?.()
  m?.srcObject?.getTracks?.().forEach((t) => t.stop())
  if (m?.src?.startsWith('blob:')) URL.revokeObjectURL(m.src)
  P.sources.splice(i, 1)
  media.splice(i, 1)
  for (const scene of P.scenes) {
    for (const key of ['src', 'bg', 'pip']) {
      if (scene[key] > i) scene[key]--
    }
  }
  for (const src of P.sources) {
    if (src.look?.backdrop > i) src.look.backdrop--
  }
  if (s.key) {
    await deleteBlob(s.key)
    await deleteBlob('proxy:' + s.key)
  }
  render()
  refreshShelf()
  toast('Source removed')
}
function filterMedia() {
  const query = $('search').value.toLowerCase().trim().split(/\s+/)
  const filter = +$('mediaFilter').value
  const rows = []
  let missing = 0
  P.sources.forEach((s, i) => {
    const m = media[i]
    const offline = s.key && (!m || m.dataset.failed)
    if (offline) missing++
    const kind = s.live
      ? 'Live'
      : m instanceof HTMLVideoElement
        ? 'Video'
        : m instanceof HTMLAudioElement || s.audio
          ? 'Audio'
          : m instanceof HTMLImageElement
            ? 'Image'
            : String(s.kind || 'File')
    const used = P.scenes.filter(
      (scene) =>
        [scene.src, scene.bg, scene.pip].includes(i) ||
        [scene.src, scene.pip].some((index) => {
          const look = cameraLook(P.sources[index]?.look)
          return look?.key && look.backdrop === i
        }),
    )
    const text = [s.name, kind, ...used.map((x) => x.name)]
      .join(' ')
      .toLowerCase()
    if (
      !query.every((word) => text.includes(word)) ||
      ![
        true,
        kind.toLowerCase() === 'video',
        kind.toLowerCase() === 'image',
        kind === 'Audio',
        s.live,
        offline,
        !used.length,
      ][filter]
    )
      return
    const details = offline
      ? m
        ? 'Decode failed'
        : 'Missing'
      : kind +
        (Number.isFinite(m?.duration)
          ? ' · ' + m.duration.toFixed(1) + ' s'
          : '')
    rows.push(
      '<div class="shelfCard">' +
        '<canvas width="320" height="180" data-thumb="' +
        i +
        '"></canvas><strong title="' +
        esc(s.name) +
        '">' +
        esc(s.name) +
        '</strong>' +
        '<small class="' +
        (offline ? 'offline' : '') +
        '">' +
        esc(details) +
        ' · ' +
        used.length +
        (used.length === 1 ? ' scene' : ' scenes') +
        '</small><div>' +
        (offline
          ? ''
          : btn(
              P.simple && !multiview ? 'Take' : 'Preview',
              'choose(' + i + ');home()',
            )) +
        (s.key
          ? btn('Relink', 'pick(' + i + ')')
          : s.live
            ? btn(
                'Reconnect',
                s.srt ? 'srtPanel(true)' : s.hardware ? 'hardwarePanel()' : s.ndi
                  ? 'ndiPanel(' + i + ')'
                  : 'capture(' + !!s.screen + ',' + i + ')',
              )
            : '') +
        (s.key && !offline && m?.play
          ? btn('Playback', 'player(' + i + ')')
          : '') +
        (s.key && !offline && kind === 'Video'
          ? btn('Inspect', 'inspectClip(' + i + ')')
          : '') +
        (!used.length
          ? btn('Remove', 'removeUnusedSource(' + i + ')', 'danger')
          : '') +
        '</div></div>',
    )
  })
  $('libraryCount').textContent =
    rows.length +
    ' of ' +
    P.sources.length +
    ' sources · ' +
    missing +
    ' missing or unreadable'
  $('results').innerHTML = rows.join('') || '<p>No matching sources</p>'
  shelfObserver.disconnect()
  document
    .querySelectorAll('[data-thumb]')
    .forEach((c) => shelfObserver.observe(c))
}
const shelfThumbs = new WeakMap()
const shelfObserver = new IntersectionObserver((entries) => {
  for (const { target: c, isIntersecting } of entries) {
    if (!isIntersecting || !c.isConnected) continue
    const m = media[+c.dataset.thumb],
      ctx = c.getContext('2d')
    const w = m?.videoWidth || m?.naturalWidth,
      h = m?.videoHeight || m?.naturalHeight
    if (w && h) {
      const scale = Math.min(c.width / w, c.height / h)
      if (!shelfThumbs.has(m) || m.srcObject) {
        ctx.drawImage(
          m,
          (c.width - w * scale) / 2,
          (c.height - h * scale) / 2,
          w * scale,
          h * scale,
        )
        if (!m.srcObject) shelfThumbs.set(m, c)
      } else ctx.drawImage(shelfThumbs.get(m), 0, 0)
    } else {
      ctx.fillStyle = '#aaaebc'
      ctx.font = '24px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(
        m instanceof HTMLAudioElement
          ? 'Audio'
          : m && !m.dataset.failed
            ? 'Loading…'
            : 'Offline',
        160,
        98,
      )
    }
  }
})

// Keep the review decoder separate from the mixer, even for a Program source.
async function inspectClip(i, useProxy = true) {
  const original = media[i],
    source = P.sources[i]
  const cached = useProxy && (await blob('proxy:' + source.key))
  if (media[i] !== original || !original?.src) return
  modal(
    'Inspect video',
    '<strong>' +
      esc(source.name) +
      '</strong><p>' +
      (cached ? 'Muted review proxy' : 'Original · muted review') +
      ' · Program uses original media</p>' +
      '<video id="clipInspector" muted playsinline controls></video>' +
      field('Scrub', 'scrubClip', 0, 'range', 'min="0" step="0.04"') +
      '<div class="row">' +
      btn('Library', 'library()') +
      (cached
        ? btn('View original', 'inspectClip(' + i + ',false)')
        : '<button id="proxyStartBtn" class="blue" onclick="createProxy(' + i + ')">Create proxy</button>' +
          '<button id="proxyCancelBtn" hidden onclick="proxyCancel=true">Cancel</button>') +
      '<small id="proxyProgress"></small></div>' +
      '<p>Proxy creation runs in real time, up to 10 minutes per clip. Keep this window open.</p>',
  )
  const v = $('clipInspector'),
    bar = $('scrubClip')
  const cleanup = new MutationObserver(() => {
    if (v.isConnected && $('panel').open) return
    cleanup.disconnect()
    v.pause()
    if (cached) URL.revokeObjectURL(v.src)
    v.removeAttribute('src')
    v.load()
  })
  cleanup.observe($('panel'), {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  bar.max = Number.isFinite(original.duration) ? original.duration : 0
  v.onloadedmetadata = () => {
    if (Number.isFinite(v.duration)) bar.max = v.duration
  }
  bar.oninput = () => {
    v.pause()
    v.currentTime = +bar.value
  }
  v.ontimeupdate = () => {
    if (!v.paused) bar.value = v.currentTime
  }
  v.src = cached ? URL.createObjectURL(cached) : original.src
}
let proxyBusy = false,
  proxyCancel = false
async function createProxy(i) {
  if (proxyBusy) return toast('Proxy creation in progress')
  const v = $('clipInspector'),
    key = P.sources[i].key
  if (!v || !Number.isFinite(v.duration) || v.duration > 600 || !v.videoWidth)
    return toast('Choose a loaded video up to 10 minutes')
  if (!window.MediaRecorder?.isTypeSupported('video/webm;codecs=vp8'))
    return toast('VP8 proxy encoding unavailable')
  proxyBusy = true
  proxyCancel = false
  if ($('proxyStartBtn')) $('proxyStartBtn').disabled = true
  if ($('proxyCancelBtn')) $('proxyCancelBtn').hidden = false
  let stream, timer, recorder
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 640 / v.videoWidth, 360 / v.videoHeight)
    canvas.width = Math.max(2, Math.floor((v.videoWidth * scale) / 2) * 2)
    canvas.height = Math.max(2, Math.floor((v.videoHeight * scale) / 2) * 2)
    const ctx = canvas.getContext('2d'),
      parts = []
    stream = canvas.captureStream(15)
    recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8',
      videoBitsPerSecond: 550000,
    })
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data)
    }
    v.controls = false
    v.muted = true
    v.playbackRate = 1
    v.currentTime = 0
    $('scrubClip').disabled = true
    await v.play()
    const started = performance.now()
    await new Promise((resolve, reject) => {
      recorder.onerror = reject
      recorder.onstop = () =>
        !proxyCancel && v.ended && parts.length ? resolve() : reject(Error('Cancelled'))
      recorder.start(1000)
      timer = setInterval(() => {
        if ($('proxyProgress')) {
          const pct = Math.min(100, Math.round((v.currentTime / (v.duration || 1)) * 100))
          $('proxyProgress').textContent = pct + '% · ' + fmtMediaTime((performance.now() - started) / 1000)
        }
        if (
          proxyCancel ||
          !v.isConnected ||
          !$('panel').open ||
          v.error ||
          v.paused ||
          performance.now() - started > v.duration * 1000 + 30000
        ) {
          clearInterval(timer)
          if (recorder.state !== 'inactive') recorder.stop()
          return
        }
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
      }, 1000 / 15)
    })
    if (!(await blob('proxy:' + key, new Blob(parts, { type: 'video/webm' }))))
      throw Error('Cache full')
    if (v.isConnected && P.sources[i]?.key === key) await inspectClip(i)
  } catch {
    if (v.isConnected) toast('Proxy creation stopped. Original retained.')
  } finally {
    clearInterval(timer)
    if (recorder?.state === 'recording') recorder.stop()
    stream?.getTracks().forEach((t) => t.stop())
    v.controls = true
    if (v.isConnected) {
      $('scrubClip').disabled = false
      if ($('proxyStartBtn')) $('proxyStartBtn').disabled = false
      if ($('proxyCancelBtn')) $('proxyCancelBtn').hidden = true
      if ($('proxyProgress')) $('proxyProgress').textContent = ''
    }
    proxyBusy = false
    proxyCancel = false
  }
}
