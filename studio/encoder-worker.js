'use strict'
// This dedicated worker only receives ImageBitmaps. No URLs or credentials.
let surface
onmessage = async ({ data: frame }) => {
  try {
    surface ??= new OffscreenCanvas(frame.width, frame.height)
    surface.getContext('bitmaprenderer').transferFromImageBitmap(frame)
    const blob = await surface.convertToBlob({
      type: 'image/jpeg',
      quality: 0.92,
    })
    if (blob.type !== 'image/jpeg' || !blob.size || blob.size > 4194304)
      throw Error()
    const bytes = await blob.arrayBuffer()
    postMessage(bytes, [bytes])
  } catch {
    postMessage(null)
  } finally {
    frame.close()
  }
}
