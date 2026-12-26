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
    await run(`reply('info',{encoder:true,screens:['Wall','Stage'].map(id=>({id,w:1920,h:1080}))});outputs();connectWall();bufferFor('audience');outputs();
      $('stageDevice').value='0';connectStage()`)
    assert.equal(await run('confidence.pending'), false)
    await run(
      "$('stageDevice').value='1';connectStage();bufferFor('stage');confidence.message='Five minutes left';drawOutputs()",
    )
    await p.waitForFunction('confidence.header[0]===1')
    assert.deepEqual(
      await run(
        '[outputBuffer.header[1],confidence.header[1],confidence.header[3],confidence.device]',
      ),
      [1920, 1280, 0, 'Stage'],
    )
    await p.locator('#stageDevice').scrollIntoViewIfNeeded()
    await p.screenshot({ path: '/tmp/independent.png' })
    await run('confidence.header[9]=1;drawStage()')
    assert.deepEqual(
      await run('[confidence.header[3],outputBuffer.header[3]]'),
      [1, 0],
    )
    await run(
      "confidence.header[0]=0;blankStage(false);setMode('Blackout');drawOutputs()",
    )
    await p.waitForFunction('confidence.header[3]===0')
    assert.equal(await run('outputBuffer.header[3]'), 1)
    await run(
      "reply('closed',{role:'audience'});$('display').value='1';connectWall()",
    )
    assert.equal(
      await run('!!confidence.buffer&&!connecting&&!outputBuffer'),
      true,
    )
    await run(
      "reply('closed',{role:'stage'});settings();probeProfiles();reply('profiles',{available:['nvenc','cpu']});P.codec=4",
    )
    assert.equal(await run('streamProfile()'), 'nvenc')
    await run(
      "home();targets[0].url='rtmps://example.invalid/';targets[0].key='fake';start('0');reply('failed',{id:'0'});reply('failed',{id:'0'})",
    )
    assert.deepEqual(
      await run("calls.filter(x=>x.action==='start').map(x=>x.codec)"),
      ['nvenc', 'cpu'],
    )
    assert.equal(await run('active.size'), 0)
    assert.match(await run('probeLabel()'), /Unverified: .*Quick Sync/)
    await run(`retryDelays.fill(50);targets[0].audioBus=4;
      targets[0].backup={url:'rtmps://backup.invalid/',key:'alternate'};
      go([0])`)
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("active.has('0')")
    await run(`reply('sending',{id:'0',fps:30,frames:40});reply('failed',{id:'0'})`)
    await p.waitForFunction("active.get('0')?.rec && active.get('0').codec==='cpu'")
    assert.deepEqual(await run(`[active.get('0').policy.audioBus,
      active.get('0').policy.attempt,active.get('0').policy.softwareFallback,
      active.get('0').policy.usingBackup,streamProfile()]`), [4,1,true,false,'nvenc'])
    await run("reply('failed',{id:'0'})")
    await p.waitForFunction("active.get('0')?.rec && active.get('0').policy.usingBackup")
    assert.equal(await run("active.get('0').codec"),'cpu')
    await run("reply('failed',{id:'0'});stop('0')")
    for (const setup of ["P.codec=1","P.codec=4;tested.ids=['nvenc']"]) {
      await run(setup + ";retryDelays.fill(5000);go([0])")
      await p.waitForSelector('#confirmDialog[open]')
      await p.click('#confirmOk')
      await p.waitForFunction("active.has('0')")
      await run("reply('sending',{id:'0',fps:30,frames:40});reply('failed',{id:'0'})")
      assert.deepEqual(await run("[active.get('0').retry,active.get('0').codec]"),[true,'nvenc'])
      await run("stop('0')")
    }
    assert.equal(await run("tested.ids=['cpu'];streamProfile()"), 'cpu')
    await run(`P.codec=4;tested=null;autoBenchmark()
      reply('profiles',{fps:P.fps,available:['nvenc','amf','qsv','cpu'],
        rates:{nvenc:85,amf:10,qsv:96,cpu:110}})`)
    assert.deepEqual(await run('tested.ids'),['qsv','nvenc','cpu','amf'])
    assert.match(await run('probeLabel()'),/below target/)
    await run(`go([0])`)
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("active.has('0')")
    await run(`reply('failed',{id:'0'})`)
    assert.equal(await run("active.get('0').codec"),'nvenc')
    await run(`reply('failed',{id:'0'})`)
    assert.equal(await run("active.get('0').codec"),'cpu')
    await run(`reply('failed',{id:'0'})`)
    assert.deepEqual(await run("[active.get('0').retry,active.get('0').attempt,active.get('0').codec]"),[true,1,'cpu'])
    await run("stop('0')")
    assert.equal(await run('active.size'),0)
    console.log('Auto benchmark ranking, alternate GPU, CPU fallback and retry budget passed')
    await run('layerPanel(1)')
    await p.selectOption('#layerSource', '2')
    await p.setInputFiles('input[type=file][accept=".json"]', {
      name: 'inset.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        '{"name":"Inset","x":10,"y":10,"width":34,"height":32,"opacity":80}',
      ),
    })
    await p.waitForFunction('P.layouts?.length===1')
    await run('sendLayer(1,true)')
    assert.deepEqual(
      await run(
        '[onAir.get(1).source,onAir.get(1).layout,validLayout({...P.layouts[0],width:100})]',
      ),
      [1, 3, false],
    )
    await run(
      `home();clearLayer(1);const cam=document.createElement('video');cam.muted=true;cam.srcObject=await navigator.mediaDevices.getUserMedia({video:true});await cam.play();media[1]=cam;layerPanel(1);sendLayer(1,true);draw($('program'),P.scenes[0],true)`.replace(
        /^/,
        '(async()=>{',
      ) + '})()',
    )
    assert.equal(
      await run("$('program').cached===null && onAir.size===1"),
      true,
    )
    assert.equal(errors.length, 0)
    console.log(
      'Independent output, emergency isolation, encoder fallback and picture layouts passed',
    )
  } finally {
    await b.close()
  }
})()
