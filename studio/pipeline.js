'use strict'

let nativeProgram = false,
  nativeStreams = false
const encodingCanvases = new WeakSet()
function pipelineSettings() {
  if (!native || !info.encoder) return ''
  return (
    '<h3>Native FFmpeg pipeline · experimental</h3>' +
    check(
      'Program recording · continuous MKV',
      'nativeProgram',
      nativeProgram,
    ) +
    check('Live destinations', 'nativeStreams', nativeStreams) +
    '<p>Uses the selected stream encoder for H.264. Choose Software, Auto or a tested GPU profile. Disable direct recording and segments for native Program. Under load, video can use a variable frame rate. Check receiver compatibility. Settings reset on restart.</p>'
  )
}
function applyPipelineSettings() {
  const record = !!$('nativeProgram')?.checked,
    live = !!$('nativeStreams')?.checked
  if ((record || live) && profileIds[+$('codec').value] === 'direct') {
    toast('Select a software or GPU encoder for the native pipeline.')
    return false
  }
  if (record && (segmentChoice || $('directRecording')?.checked)) {
    toast('Turn off direct recording and MKV segmentation first.')
    return false
  }
  nativeProgram = record
  nativeStreams = live
  return true
}
function attachPictures(memory, { id, session }) {
  const job = active.get(id)
  if (
    !job?.pipeline ||
    job.session !== session ||
    memory.byteLength !== 4194304 ||
    job.pictures
  )
    return native.releaseBuffer(memory)
  job.pictures = memory
}
function releasePictures(job) {
  if (!job?.pictures) return
  native.releaseBuffer(job.pictures)
  job.pictures = null
}
function pipelineFailure(job) {
  if (active.get(job.id) !== job || job.stopping) return
  post('stop', job.id)
  fail(job.id)
}
// Share one asynchronous JPEG snapshot between all consumers of a canvas.
// A slow output can only occupy its own slot, never a queue of frames.
function publishPictures(now) {
  const groups = new Map()
  for (const job of active.values()) {
    if (!job.pipeline || job.stopping || !job.prepared) continue
    if (now - job.lastAck > 5000) {
      pipelineFailure(job)
      continue
    }
    if (!job.pictures || job.awaiting) continue
    const c = job.canvas
    if (encodingCanvases.has(c)) continue
    if (!groups.has(c)) groups.set(c, [])
    groups.get(c).push(job)
  }
  for (const [canvas, jobs] of groups) capturePicture(canvas, jobs)
}
const pictureWorkers = new WeakMap()
async function capturePicture(canvas, jobs) {
  encodingCanvases.add(canvas)
  let worker = pictureWorkers.get(canvas)
  const signature = canvas.cached
  try {
    if (!worker) {
      worker = new Worker('encoder-worker.js')
      pictureWorkers.set(canvas, worker)
    }
    if (!signature || worker.signature !== signature) {
      const frame = await createImageBitmap(canvas)
      const data = await new Promise((resolve, reject) => {
        const deadline = setTimeout(reject, 5000)
        worker.onmessage = (e) => {
          clearTimeout(deadline)
          resolve(e.data)
        }
        worker.onerror = () => {
          clearTimeout(deadline)
          reject()
        }
        worker.postMessage(frame, [frame])
      })
      if (!data) throw Error('JPEG conversion failed')
      worker.bytes = new Uint8Array(data)
      worker.signature = signature
    }
    for (const j of jobs) {
      if (active.get(j.id) !== j || j.stopping || !j.pictures) continue
      if (
        j.lastPicture === worker.bytes &&
        performance.now() - j.lastAck < 1000
      )
        continue
      new Uint8Array(j.pictures).set(worker.bytes)
      j.lastPicture = worker.bytes
      j.awaiting = true
      post('picture', j.id, { session: j.session, length: worker.bytes.length })
    }
  } catch {
    worker?.terminate()
    pictureWorkers.delete(canvas)
    jobs.forEach(pipelineFailure)
  } finally {
    encodingCanvases.delete(canvas)
  }
}
