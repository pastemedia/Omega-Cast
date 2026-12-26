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
      window.calls = []
      window.reply = (type, extra = {}) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, ...extra } }),
        )
      bridge.releaseBuffer = () => {}
      bridge.postMessage = (msg) => calls.push(msg)
      window.bufferFor = (role) =>
        bridge.dispatchEvent(
          Object.assign(new Event('sharedbufferreceived'), {
            additionalData: { role, backend: 'GPU', hotkey: 1 },
            getBuffer: () => new ArrayBuffer(64 + 4096 * 4096 * 4),
          }),
        )
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await p.mouse.click(4, 4)
    await run(`resume();mute(0);inputChecks()`)
    assert.ok(await p.isDisabled('#pfl0'))
    await run(`monitorGain.gain.value=1;inputChecks()
      const tone=window.testTone=ctx.createOscillator(), pad=ctx.createGain()
      pad.gain.value=.25
      tone.connect(pad).connect(channels[0].input)
      tone.start()
      const taps=mixes.map(m=>{const tap=ctx.createAnalyser();m.ceiling.connect(tap);return tap})
      function peak(i) {
        const b=new Float32Array(2048)
        taps[i].getFloatTimeDomainData(b)
        return Math.max(...b)
      }`)
    await p.click('#pfl0')
    await p.waitForFunction('peak(3)>.01')
    assert.ok(await run('[0,1,2,4].every(i=>peak(i)<.0001)'))
    await p.waitForFunction('channels[0].inputHold > -13')
    assert.ok(await run('channels[0].inputHold < -11'))
    await run("$('inputTrim0').value=12;$('inputTrim0').dispatchEvent(new Event('input'))")
    await p.waitForFunction("channels[0].inputHold > -1")
    await p.locator('#panel').screenshot({path:'/tmp/input33.png'})
    await run('mute(3)')
    await p.waitForFunction('peak(3)<.0001')
    await run('mute(3)')
    await p.click('#pfl1')
    assert.ok(await run('channels[0].pfl.gain.value===0&&listeningInput===1'))
    await p.keyboard.press('Escape')
    await p.waitForFunction('listeningInput===-1&&monitorProgram.gain.value===1')
    await run('inputChecks();selectPfl(0);audioDesk()')
    assert.equal(await run('listeningInput'),-1)
    await run(`home();testTone.stop();reply('info',{encoder:true,screens:[],free:42949672960})
      targets[0].key='test';retryDelays.fill(30)
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false})`)
    const interrupt = async () => {
      await run("go([0])")
      await p.waitForSelector('#confirmDialog[open]')
      await p.click('#confirmOk')
      await p.waitForFunction("active.has('0')")
      await run("reply('failed',{id:'0'})")
      await p.waitForFunction("active.get('0')?.networkDeadline")
      assert.match(await run("healthSignal(active.get('0'))"), /Waiting for network/)
    }
    await interrupt()
    await run("const old=active.get('0');stop('0');resumeRetry(old)")
    assert.equal(await run('active.size'),0)
    await interrupt()
    await run("active.get('0').networkDeadline=Date.now()-1;resumeRetry(active.get('0'))")
    assert.equal(await run("targets[0].status"),'Failed')
    await interrupt()
    await run('broadcast()')
    await p.getByRole('button',{name:'Retry now'}).click()
    await p.waitForFunction("active.get('0')?.rec")
    assert.equal(await run("active.get('0').policy.attempt"),1)
    await run("home();reply('failed',{id:'0'})")
    await p.waitForFunction("active.get('0')?.networkDeadline")
    await run("delete navigator.onLine;window.dispatchEvent(new Event('online'))")
    await p.waitForFunction("active.get('0')?.rec")
    assert.equal(await run("active.get('0').policy.attempt"),2)
    assert.equal(await run("calls.filter(c=>c.action==='start').length"),5)
    assert.deepEqual(errors,[])
    console.log('Input trim, PFL isolation, master mute, retry cancellation, expiry and reconnect passed')
  } finally {
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
