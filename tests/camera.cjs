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
    await run(`reply('info',{encoder:true,screens:[],folder:'Test'})
      window.chunks={}
      native.postMessage=msg=>{
        const {id,action,data}=msg
        if(action!=='chunk')calls.push(msg)
        if(action==='start')setTimeout(()=>reply('ready',{id}),5)
        if(action==='chunk'){(chunks[id]??=[]).push(data);setTimeout(()=>reply('ack',{id}),5)}
        if(action==='stop')setTimeout(()=>reply('stopped',{id}),5)
      }
      cameraBank();bankCue(1);cameraDesk()
      window.adjust=(name,value)=>{const el=$(name);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))}
      adjust('cam_saturation',119);adjust('cam_contrast',109);adjust('cam_warmth',20)`)
    if (process.env.CAMERA_IMAGE)
      await p.locator('#panel').screenshot({ path: process.env.CAMERA_IMAGE })
    assert(await run('!P.sources[1].look'))
    await run('applyCameraLook()')
    assert(await run('P.sources[1].look.saturation===119&&!P.sources[0].look'))
    await run(`rotationPanel();document.querySelectorAll('[data-shot]').forEach((el,i)=>el.checked=i<3)
      $('cycleSeconds').value=2;startCycle()`)
    await p.waitForFunction('P.program===1')
    await run('window.lost=media[2];media[2]=null;rotateAngle(cameraCycle)')
    assert.equal(await run('P.program'), 0)
    await run("media[2]=lost;take('Cut')")
    assert(await run('!cameraCycle'))
    await run(
      `rotationPanel();document.querySelectorAll('[data-shot]').forEach((el,i)=>el.checked=i<3);startCycle();black();black()`,
    )
    assert(await run('!cameraCycle'))
    await run(`home()
      window.chart=surface(320,180)
      window.paintChart=()=>{const c=chart.getContext('2d');c.fillStyle='lime';c.fillRect(0,0,160,180);c.fillStyle='red';c.fillRect(160,0,160,180)}
      paintChart()
      window.timerChart=setInterval(paintChart,60)
      window.cam=document.createElement('video');cam.muted=true;cam.srcObject=chart.captureStream(15)
      window.camIndex=append({name:'Test camera',live:true});media[camIndex]=cam
      window.track=cam.srcObject.getVideoTracks()[0]
      window.device={whiteBalanceMode:'continuous',colorTemperature:5000,exposureMode:'continuous',exposureTime:10,pan:0}
      track.getCapabilities=()=>({pan:{min:-5,max:5},exposureTime:{min:1,max:50,step:1},colorTemperature:{min:3000,max:8000,step:100},exposureMode:['continuous','manual'],whiteBalanceMode:['continuous','manual']})
      track.getSettings=()=>({...device})
      track.applyConstraints=async({advanced})=>Object.assign(device,advanced[0])
      cam.play()`)
    await p.waitForFunction('sourceReady(camIndex)')
    await run(
      `cameraDesk();$('whiteBalanceMode').value='manual';$('colorTemperature').value='6400';$('exposureMode').value='manual';$('exposureTime').value='18';applyDeviceSettings()`,
    )
    assert.deepEqual(
      await run('[device.colorTemperature,device.exposureTime]'),
      [6400, 18],
    )
    await run(
      'cameraPreset(camIndex,6,true);device.pan=4;cameraPreset(camIndex,6,false)',
    )
    assert.equal(await run('device.pan'), 0)
    await p.selectOption('#camInspect', '1')
    await p.locator('#cameraView').click({ position: { x: 80, y: 60 } })
    assert.equal(await run('+$("cam_key").value'), 3)
    await p.selectOption('#camInspect', '2')
    assert(
      await run(
        `(()=>{const c=$('cameraView').getContext('2d');return c.getImageData(70,100,1,1).data[0]<10&&c.getImageData(650,100,1,1).data[0]>245})()`,
      ),
    )
    await run(
      `window.back=new Image();const bg=surface(32,18);const c=bg.getContext('2d');c.fillStyle='blue';c.fillRect(0,0,32,18);back.src=bg.toDataURL();back.decode()`,
    )
    await run(
      `media[2]=back;adjust('cam_backdrop',2);applyCameraLook();home();render()`,
    )
    assert(await run('P.sources[camIndex].look.backdrop===2'))
    const { execFileSync } = require('child_process')
    for (const processed of [false, true]) {
      await run('window.chunks={};startIso(camIndex,' + processed + ');home()')
      await p.waitForFunction('chunks.iso1?.length>=3')
      await run("stop('iso1')")
      await p.waitForFunction('!active.size')
      const input = Buffer.concat(
        (await run('chunks.iso1')).map((x) => Buffer.from(x, 'base64')),
      )
      const frame = execFileSync(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-i',
          'pipe:0',
          '-vf',
          'select=gte(n\\,2)',
          '-frames:v',
          '1',
          '-pix_fmt',
          'rgb24',
          '-f',
          'rawvideo',
          'pipe:1',
        ],
        { input },
      )
      const rgb = (x) =>
        Array.from(frame.slice((320 * 80 + x) * 3, (320 * 80 + x) * 3 + 3))
      console.log(processed ? 'Processed' : 'Clean', rgb(80), rgb(240))
      assert(rgb(80)[processed ? 2 : 1] > 205 && rgb(240)[0] > 205)
    }
    await run('clearInterval(timerChart);track.stop();save()')
    await p.reload()
    assert.equal(await run('P.sources[1].look.saturation'), 119)
    assert.deepEqual(errors, [])
    console.log(
      'Camera draft, rotation, device controls, PTZ, key matte and clean/processed ISO decoding passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
