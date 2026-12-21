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
      window.reply = (type, extra) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, ...extra } }),
        )
      const slots = {}
      window.startedJobs = {}
      window.counts = {}
      window.audioPackets = {}
      window.releases = 0
      bridge.releaseBuffer = () => releases++
      bridge.postMessage = (msg) => {
        const { action, id, session, length } = msg
        if (action === 'start') {
          startedJobs[id] = msg
          counts[id] = 0
          audioPackets[id] = []
          const slot = (slots[id] = new ArrayBuffer(4194304))
          bridge.dispatchEvent(
            Object.assign(new Event('sharedbufferreceived'), {
              additionalData: { role: 'encoder', id, session },
              getBuffer: () => slot,
            }),
          )
          setTimeout(() => reply('ready', { id }), 1)
        }
        if (action === 'picture') {
          const view = new Uint8Array(slots[id], 0, length)
          if (view[0] !== 255 || view[1] !== 216 || view.at(-1) !== 217)
            throw Error('Expected complete JPEG')
          const copy = view.slice()
          counts[id]++
          reply('pictureAck', { id, session: session - 1 })
          setTimeout(() => {
            if (!copy.every((v, i) => view[i] === v))
              throw Error('Picture overwritten before ack')
            reply('pictureAck', { id, session })
          }, 90)
        }
        if (action === 'chunk') {
          audioPackets[id].push(msg.data)
          setTimeout(() => reply('ack', { id }), 2)
        }
        if (action === 'stop') setTimeout(() => reply('stopped', { id }), 2)
      }
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run(
      "reply('info',{encoder:true,folder:'Test',screens:[]});settings()",
    )
    await p.selectOption('#codec', '0')
    await p.check('#nativeProgram')
    await p.check('#nativeStreams')
    await p.getByRole('button', { name: 'Apply settings', exact: true }).click()
    await run(
      "record();start('0','cpu',null,newPolicy(targets[0]));targets[2].audioBus=4;targets[2].audioDelayMs=120;start('2','cpu',null,newPolicy(targets[2]))",
    )
    await p.waitForFunction(
      "['record','0','2'].every(i=>counts[i]>=2 && audioPackets[i].length>=2)",
    )
    assert(
      await run(
        'startedJobs.record.audioDelayMs===undefined && startedJobs[2].audioDelayMs===120 && startedJobs.record.pipeline && startedJobs.record.width===1920 && startedJobs[2].height===1280 && startedJobs[2].width===720',
      ),
    )
    assert(
      await run(
        "active.get('2').rec.stream.getAudioTracks()[0]===mixes[4].dest.stream.getAudioTracks()[0] && active.get('record').rec.stream.getVideoTracks().length===0",
      ),
    )
    await run(
      "reply('sending',{id:'record',fps:30,frames:30,kbps:3500,speed:1,dropped:0,repeats:3,replaced:1});monitorPanel()",
    )
    assert.match(await p.innerText('#outputStats'), /3 repeated/)
    await run(() => {
      const port = () => ({ buffer:{}, header:new Int32Array(16), pixels:new Uint8Array(1920*1080*4) })
      outputBuffer = port()
      wallWindow = { native:true }
      Object.assign(wallB,port(),{mode:'Live'})
      Object.assign(confidence,port(),{blank:false})
      window.beforeBlack = { ...counts }
    })
    await p.keyboard.press('Control+Shift+b')
    assert.deepEqual(await run('[wallMode,wallB.mode,confidence.blank,active.size]'),
      ['Blackout','Blackout',false,3])
    await run("setMode('Live');setSecond('Live')")
    assert.deepEqual(await run('[outputBuffer.header[3],wallB.header[3]]'),[1,1])
    await p.waitForFunction("['record','0','2'].every(i=>counts[i]>beforeBlack[i])")
    await run("armWall(0);restoreWall()")
    assert.equal(await run('roomLocks[0]'),true)
    await run("armWall(0);outputBuffer.header[13]++;outputBuffer.header[9]=5;restoreWall();refreshRecovery()")
    assert.equal(await run("$('armWall0').disabled"),true)
    await run("outputBuffer.header[9]=6;outputBuffer.header[0]=0;refreshRecovery()")
    await p.click('#armWall0')
    await run("outputBuffer.header[13]++;refreshRecovery()")
    await p.click('#restoreActions .blue')
    assert.deepEqual(await run('[wallMode,wallB.mode,confidence.blank,stats.backend]'),['Live','Blackout',false,'GPU'])
    await run("armWall(1);wallB.header[13]++;restoreRequest.until=0;restoreWall()")
    assert.equal(await run('roomLocks[1]'),true)
    await run("armWall(1);wallB.header[0]=0;wallB.header[13]++;restoreWall()")
    assert.deepEqual(await run('[wallMode,wallB.mode,confidence.blank,active.size]'),['Live','Live',false,3])
    await run("home();outputBuffer=null;wallWindow=null;wallB.buffer=confidence.buffer=null;stop('record');stop('0');stop('2')")
    await p.waitForFunction('!active.size')
    assert.equal(await run('releases'), 3)
    const packets = await run('audioPackets.record')
    require('node:child_process').execFileSync(
      'ffmpeg',
      ['-v', 'error', '-xerror', '-i', 'pipe:0', '-f', 'null', '-'],
      { input: Buffer.concat(packets.map((x) => Buffer.from(x, 'base64'))) },
    )
    assert.deepEqual(errors, [])
    console.log(
      'Program, portrait, audio bus, slot ownership and cleanup passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
