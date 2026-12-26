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
      viewport: { width: 1440, height: 1320 },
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
      window.reply = (type, id) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, id } }),
        )
      window.framesByID = {}
      window.opened = []
      bridge.postMessage = ({ action, id, data }) => {
        if (!id?.startsWith('stem-')) return
        if (action === 'start') {
          opened.push(id)
          framesByID[id] = []
        }
        if (action === 'chunk') {
          framesByID[id].push(data)
          setTimeout(() => reply('ack', id), 5)
        }
        if (action === 'stop') setTimeout(() => reply('stopped', id), 5)
      }
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.click('#studioMixer')
    await p.waitForFunction(() => gateState !== 'Loading')
    assert.equal(await run('gateState'), 'Ready')
    await run(`window.tones=[375,750,1500].map((hz,i)=>{
      const o=ctx.createOscillator(),v=ctx.createGain()
      o.frequency.value=hz;v.gain.value=.08
      o.connect(v).connect(channels[i].gain);o.start()
      return v
    })
    window.peakFor=i=>{const buf=new Float32Array(512);channels[i].meter.getFloatTimeDomainData(buf);return Math.max(...buf)}
    window.setSlider=(id,n)=>{const el=$(id);el.value=n;el.dispatchEvent(new Event('input'))}`)
    await p.waitForFunction(() => peakFor(0) > 0.07)
    await run("setSlider('gate0',-10)")
    await p.waitForFunction(() => peakFor(0) < 0.001)
    await run(
      "setSlider('gate0',-90);setSlider('freq10',375);setSlider('gain10',6);setSlider('width10',2);setSlider('sync1',150)",
    )
    await p.waitForFunction(
      () => peakFor(0) > 0.145 && channels[1].sync.delayTime.value > 0.149,
    )
    await run("setSlider('ratio0',8);setSlider('threshold0',-34)")
    await p.waitForFunction(() => channels[0].comp.reduction < -8)
    await run(
      "showBus(2);setSlider('pan0',50);setSlider('send1',30);setSlider('busLimit',-12)",
    )
    assert.deepEqual(
      await run(
        '[mixes[2].stems[0].pan.pan.value,mixes[1].stems[0].pan.pan.value,mixes[2].compressor.threshold.value,mixes[1].compressor.threshold.value]',
      ),
      [0.5, 0, -12, -4],
    )
    assert(await run('Math.max(...mixes[2].ceiling.curve)<.252'))
    if (process.env.AUDIO_IMAGE)
      await p.locator('#panel').screenshot({ path: process.env.AUDIO_IMAGE })
    await run("setSlider('stripLevel0',75)")
    assert.equal(
      await run("document.querySelector('#mixer input').value"),
      '75',
    )
    await run("setSlider('stripLevel0',100);resetStrip(0)")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    await run("resetStrip(1)")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    await run("mute(3)")
    assert(await run('mixes[1].stems.every(s=>s.master.gain.value===0)'))
    await run(
      'mute(3);startStems();opened.slice(0,3).forEach(id=>reply("ready",id))',
    )
    assert(
      await run('stemIds.every(id=>active.get(id).rec.state==="inactive")'),
    )
    await run('reply("ready",opened[3])')
    await p.waitForFunction(() =>
      Object.values(framesByID).every((x) => x.length >= 5),
    )
    await run('stopStems()')
    await p.waitForFunction(() => !stemsActive())
    const tracks = await run('framesByID')
    const { execFileSync } = require('child_process')
    for (const [id, frames] of Object.entries(tracks)) {
      const input = Buffer.concat(frames.map((x) => Buffer.from(x, 'base64')))
      if (process.env.AUDIO_TRACKS)
        fs.writeFileSync(
          path.join(process.env.AUDIO_TRACKS, id + '.webm'),
          input,
        )
      const raw = execFileSync(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-i',
          'pipe:0',
          '-ac',
          '1',
          '-ar',
          '48000',
          '-f',
          'f32le',
          'pipe:1',
        ],
        { input, maxBuffer: 16000000 },
      )
      const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4)
      assert(pcm.length > 48000)
      const levels = [375, 750, 1500].map((hz) => {
        let a = 0,
          b = 0
        for (let n = 12000; n < 36000; n++) {
          const t = (2 * Math.PI * hz * n) / 48000
          a += pcm[n] * Math.sin(t)
          b += pcm[n] * Math.cos(t)
        }
        return Math.hypot(a, b) / 12000
      })
      console.log(
        id,
        levels.map((x) => x.toFixed(4)),
      )
      levels.forEach((x, i) =>
        assert(
          id === 'stem-mix' ||
            id === ['stem-mic', 'stem-media', 'stem-screen'][i]
            ? x > 0.025
            : x < 0.004,
        ),
      )
    }
    await run(
      'startStems();reply("ready","stem-mic");reply("failed","stem-media");reply("ready","stem-screen");reply("ready","stem-mix")',
    )
    await p.waitForFunction(() => !stemsActive())
    await run(
      'startStems();stemIds.forEach(id=>reply("ready",id));reply("lowSpace")',
    )
    await p.waitForFunction(() => !stemsActive())
    assert.deepEqual(errors, [])
    console.log(
      'Audio Studio DSP, bus isolation, four decoded tracks and failure cleanup passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
