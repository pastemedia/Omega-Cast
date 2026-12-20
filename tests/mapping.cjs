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
    await run(
      `reply('info',{encoder:true,screens:['Left','Right','Presenter'].map(id=>({id,w:1920,h:1080}))});outputs()`,
    )
    await p.getByText('LED mapper · Walls A and B').click()
    await p.getByText('Right half', { exact: true }).click()
    await p.getByText('Serpentine', { exact: true }).click()
    await p.fill('#edge0', '15')
    await p.fill('#rgb1', '72')
    const box = await p.locator('#mapPins').boundingBox()
    await p.mouse.move(box.x + 2, box.y + 2)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * 0.08, box.y + box.height * 0.12)
    await p.mouse.up()
    await p.waitForTimeout(500)
    await p.screenshot({ path: '/tmp/map8.png' })
    assert.equal(await run('mapping.failed'), false)
    assert.equal(
      await run("getComputedStyle($('mapPins')).backgroundColor"),
      'rgba(0, 0, 0, 0)',
    )
    assert.ok(
      await run(
        "$('mapImage').getContext('2d').getImageData(300,200,50,50).data.some((v,i)=>i%4!==3&&v>10)",
      ),
    )
    assert.equal(await run('P.maps[0].enabled'), false)
    assert.equal(await run('mapping.m.pins[0]>6'), true)
    await p.click('#mapApply')
    assert.deepEqual(
      await run('[P.maps[0].crop,P.maps[0].rgb[1],P.maps[0].order[4]]'),
      [[50, 0, 50, 100], 72, 7],
    )
    await p.fill('#crop2', '95')
    await p.click('#mapApply')
    assert.equal(await run('P.maps[0].crop[2]'), 50)
    const result = await run(`(()=>{
      const src=surface(100,100),c=src.getContext('2d'),out=surface(100,100)
      c.fillStyle='red';c.fillRect(0,0,100,50);c.fillStyle='blue';c.fillRect(0,50,100,50)
      const m=mapDefaults(),sample=(x,y)=>Array.from(out.getContext('2d').getImageData(x,y,1,1).data).slice(0,3)
      const read=()=>{projectWall(src,out,m);return [sample(10,10),sample(50,80)]}
      const normal=read();m.order[0]=-1;const muted=read();m.order[0]=0;m.crop=[0,50,100,50];const slice=read()
      m.rgb[2]=50;const blue=read();m.edge=[40,0,0,0];const fade=read()
      m.pins=[25,25,100,0,100,100,0,100];const pin=read()
      return {normal,muted,slice,blue,fade,pin}
    })()`)
    assert.deepEqual(result.normal, [
      [255, 0, 0],
      [0, 0, 255],
    ])
    assert.deepEqual(result.muted[0], [0, 0, 0])
    assert.deepEqual(result.slice[0], [0, 0, 255])
    assert.ok(Math.abs(result.blue[0][2] - 128) <= 1)
    assert.ok(result.fade[0][2] < 40 && result.fade[0][2] > 0)
    assert.deepEqual(result.pin[0], [0, 0, 0])
    await run(
      `P.width=320;P.height=180;outputs();connectWall();bufferFor('audience');outputs();$('stageDevice').value='2';connectStage();bufferFor('stage');mapPanel(1);$('wallBDevice').value='0';connectSecond()`,
    )
    assert.equal(await run('wallB.pending'), false)
    await run("$('wallBDevice').value='1';connectSecond();bufferFor('second')")
    assert.equal(await run('wallB.header[3]'), 1)
    await run(
      "$('mapScene').value='2';sliceMap(0,50);applyMap();setSecond('Live');drawOutputs()",
    )
    assert.deepEqual(
      await run('[P.wallB,wallB.header[1],wallB.header[2],wallB.header[3]]'),
      [1, 320, 180, 0],
    )
    await run('wallB.header[9]=1;renderWallB()')
    assert.deepEqual(
      await run('[wallB.header[3],outputBuffer.header[3],confidence.blank]'),
      [1, 0, false],
    )
    await run("reply('closed',{role:'second'})")
    assert.equal(
      await run('!!outputBuffer&&!!confidence.buffer&&!wallB.buffer'),
      true,
    )
    await run('P.scenes[0].wallB=3;finishCue({index:0})')
    assert.equal(await run('P.wallB'), 3)
    assert.equal(errors.length, 0)
    console.log(
      'Pixel tests, cabinet order, draft isolation, corner drag, three outputs and emergency isolation passed',
    )
  } finally {
    await b.close()
  }
})()
