const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('path'),
  fs = require('fs')
;(async () => {
  let b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  })
  try {
    let p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      acceptDownloads: true,
    })
    p.setDefaultTimeout(30000)
    let errors = []
    p.on('pageerror', (e) => {
      console.log(e.message)
      errors.push(e)
    })
    p.on('dialog', (d) => d.accept())
    await p.context().route('https://cast.local/**', (r) =>
      r.fulfill({
        path: path.join(
          process.cwd(),
          'studio',
          new URL(r.request().url()).pathname,
        ),
      }),
    )
    await p.addInitScript(() => {
      const bridge = (window.chrome.webview = new EventTarget())
      const reply = (type, id) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, id } }),
        )
      window.packets = []
      window.released = 0
      bridge.releaseBuffer = () => released++
      window.buffer = new ArrayBuffer(4 * 1024 * 1024)
      const offer = (memory, session) =>
        bridge.dispatchEvent(
          Object.assign(new Event('sharedbufferreceived'), {
            additionalData: { role: 'recording', session },
            getBuffer: () => memory,
          }),
        )
      bridge.postMessage = ({ action, id, session, length, data, direct }) => {
        if (id !== 'record') return
        if (action === 'start') {
          window.isDirect = direct
          offer(new ArrayBuffer(10), session)
          offer(new ArrayBuffer(buffer.byteLength), session - 1)
          offer(buffer, session)
          setTimeout(() => reply('ready', id), 10)
        }
        if (action === 'chunk') {
          if (data || !session || !length)
            throw Error('Expected shared recording bytes')
          const snapshot = new Uint8Array(buffer, 0, length)
          const copy = snapshot.slice()
          setTimeout(() => {
            if (!copy.every((v, i) => v === snapshot[i]))
              throw Error('Overwrite before acknowledgement')
            packets.push(copy)
            reply('ack', id)
          }, 30)
        }
        if (action === 'stop') setTimeout(() => reply('stopped', id), 10)
      }
    })
    await p.goto('https://cast.local/index.html')
    await p.waitForFunction(
      'media.length===6 && media.every(m=>m.naturalWidth)',
    )
    if (process.env.DIRECT_RECORD) {
      await p.evaluate('settings()')
      await p.check('#directRecording')
      await p
        .getByRole('button', { name: 'Apply settings', exact: true })
        .click()
    }
    await p.click('#rec')
    await p.waitForFunction('packets.length>=2')
    await p.waitForTimeout(6000)
    await p.click('#rec')
    await p.waitForFunction("!active.has('record')")
    assert.equal(await p.evaluate('released'), 3)
    assert.equal(await p.evaluate('isDirect'), !!process.env.DIRECT_RECORD)
    const data = await p.evaluate(async () => {
      const reader = new FileReader()
      return await new Promise((resolve) => {
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(new Blob(packets))
      })
    })
    const bytes = Buffer.from(data, 'base64')
    const { execFileSync } = require('node:child_process')
    execFileSync(
      'ffmpeg',
      ['-v', 'error', '-xerror', '-i', 'pipe:0', '-f', 'null', '-'],
      { input: bytes },
    )
    const codec = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-count_packets',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=codec_name',
        '-of',
        'csv=p=0',
        'pipe:0',
      ],
      { input: bytes, encoding: 'utf8' },
    ).trim()
    assert.equal(codec, process.env.DIRECT_RECORD ? 'h264' : 'vp8')
    if (process.env.RECORD_FIXTURE)
      fs.writeFileSync(process.env.RECORD_FIXTURE, bytes)
    assert(
      await p.evaluate(() => {
        const h = new Int32Array(16),
          port = { header: h, last: 'slide', sentAt: 10 }
        h[10] = 55
        const pending = staticDelivered(port, 'slide', 259)
        const retry = !staticDelivered(port, 'slide', 260)
        h[11] = 55
        return (
          pending &&
          retry &&
          staticDelivered(port, 'slide', 900) &&
          !staticDelivered(port, 'new', 900)
        )
      }),
    )
    assert.deepEqual(errors, [])
    console.log(
      'Shared recording decoded, acknowledgements, release and static retry passed',
      bytes.length,
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
