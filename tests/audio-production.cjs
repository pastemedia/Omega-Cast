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
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.click('#studioMixer')
    await p.waitForFunction(
      () => processorStatus !== 'Loading' && gateState !== 'Loading',
    )
    assert.equal(await run('processorStatus'), 'Ready')
    await run('home();if(!multiview)toggleMultiview();audioDesk()')
    await p.getByText('Broadcast mixes', { exact: true }).click()
    await p.selectOption('#routeLive1', '4')
    await run(`mixes.forEach((m,i)=>setBusLimit(i,0));window.policyB=newPolicy(targets[1])
      active.set('1',{retry:true})
      chooseBroadcast(1,{value:'0'})
      active.delete('1')
      window.tones=[250,1000].map((hz,i)=>{
        const o=ctx.createOscillator(),v=ctx.createGain()
        o.frequency.value=hz; v.gain.value=i?.1:0
        o.connect(v).connect(channels[i].gain);o.start()
        return v
      })
      window.setSlider=(id,n)=>{const el=$(id);el.value=n;el.dispatchEvent(new Event('input'))}
      setSlider('trimBus4',-6);setSlider('delayBus4',300)
    `)
    assert.deepEqual(
      await run(
        '[targets[1].audioBus,policyB.audioBus,newPolicy(targets[0]).audioBus]',
      ),
      [4, 4, 0],
    )
    assert(
      await run(
        'Math.abs(mixes[4].sync.delayTime.value-.3)<.001 && mixes[0].sync.delayTime.value===0',
      ),
    )
    await p.waitForFunction(
      () =>
        Math.abs(mixes[0].reading?.short + 20) < 0.4 &&
        Math.abs(mixes[4].reading?.short + 26) < 0.4,
    )
    assert(
      await run(
        "!!$('level0') && $('broadcastLevel0').querySelector('output').textContent.includes('-20.')",
      ),
    )
    await p.check('#enableSpeech')
    await p.uncheck('#duckBus4')
    if (process.env.MIX_SCREENSHOT)
      await p.locator('#panel').screenshot({ path: process.env.MIX_SCREENSHOT })
    await run('tones[0].gain.value=.06;mixes[2].stems[0].gain.value=0;home()')
    // Read the media send in isolation while a mic drives the sidechain.
    await run('mixes[0].stems[0].listen.disconnect(mixes[0].trim)')
    await p.waitForFunction(
      () => Math.abs(mixes[0].reading.momentary + 32) < 0.5,
    )
    assert(
      await run(
        'Math.abs(mixes[2].reading.momentary+20)<.4 && mixes[4].reading.peak>-25',
      ),
    )
    await run('tones[1].gain.value=0')
    await p.waitForFunction(() => mixes[0].reading.peak < -90)
    await run('tones[0].gain.value=0;tones[1].gain.value=.1')
    await p.waitForFunction(
      () => Math.abs(mixes[0].reading.momentary + 20) < 0.4,
    )
    await run('mute(3)')
    await p.waitForFunction(() => mixes.every((m) => m.reading.peak < -90))
    assert.deepEqual(errors, [])
    console.log('Broadcast audio tests passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
