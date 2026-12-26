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
    await run(`reply('info',{encoder:true,screens:[],free:42949672960});destinationDialog(0)
      $('server').value='rtmp://127.0.0.1:19461/live'
      $('key').value='primary'
      $('backupUrl').value='rtmp://127.0.0.1:19462/live'
      $('backupKey').value='alternate'
      $('streamDelay').value='120.5';configure(0)`)
    assert.equal(await run('targets[0].key'),'')
    await run(`$('streamDelay').value='120';configure(0)
      Object.assign(targets[1],{url:'rtmp://127.0.0.1:19462/live/',key:'alternate'})
      reliabilityPanel()`)
    const readiness = await run("$('content').textContent")
    assert.match(readiness,/Duplicate route/)
    assert.match(readiness,/Live A · 120 ms/)
    assert(!readiness.includes('alternate'))
    await run(`go([0,1])`)
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmCancel')
    await p.waitForFunction("!$('confirmDialog').open")
    await run(`Object.assign(targets[1],{url:'',key:''});reliabilityPanel()`)
    assert.equal(await run('active.size'),0)
    assert.equal(await run('!!targets[0].backup'), true)
    assert(!(await run("JSON.stringify(P).includes('alternate')")))
    await p.selectOption('#segmentMode', '1')
    await p.locator('#panel').screenshot({ path: '/tmp/readiness13.png' })
    await run('home();record()')
    assert.equal(
      await run("calls.find(m=>m.id==='record'&&m.action==='start').segment"),
      1,
    )
    await run("reply('failed',{id:'record'});go([0])")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("active.has('0')")
    await run("reply('failed',{id:'0'})")
    assert(await run("active.get('0').retry"))
    await run("stop('0')")
    assert(await run("!active.has('0')"))
    await run(`retryDelays.fill(25);go([0])`)
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("active.has('0')")
    await run("reply('failed',{id:'0'})")
    for (let i = 1; i <= 3; i++) {
      await p.waitForFunction('active.get("0")?.rec')
      assert.equal(await run("calls.filter(c=>c.action==='start').at(-1).audioDelayMs"),120)
      assert.equal(
        await run(
          "calls.filter(c=>c.action==='start').at(-1).url.split('/').at(-1)",
        ),
        i === 1 ? 'primary' : 'alternate',
      )
      await run("reply('failed',{id:'0'})")
    }
    assert(await run("!active.size&&targets[0].status==='Failed'"))
    await run('retryDelays.splice(0,3,3000,6000,12000)')
    const { spawn, execFileSync } = require('node:child_process')
    const temp = fs.mkdtempSync('/tmp/cast-rtmp-')
    const procs = []
    function launch(args) {
      const proc = spawn(
        'ffmpeg',
        ['-hide_banner', '-loglevel', 'error', ...args],
        { cwd: temp, stdio: ['pipe', 'pipe', 'ignore'] },
      )
      procs.push(proc)
      proc.stdin.on('error', () => {})
      return proc
    }
    const destinations = [
      'rtmp://127.0.0.1:19461/live/primary',
      'rtmp://127.0.0.1:19462/live/alternate',
    ]
    try {
      const listeners = destinations.map((url, i) =>
        launch([
          '-listen',
          '1',
          '-i',
          url,
          '-c',
          'copy',
          '-f',
          'flv',
          i + '.flv',
        ]),
      )
      let sender
      const starts = []
      const signal = (type) =>
        p
          .evaluate(
            (type) =>
              reply(type, {
                id: '0',
                fps: 24,
                speed: 1,
                kbps: 800,
                dropped: 0,
              }),
            type,
          )
          .catch(() => {})
      await p.exposeFunction('sendLocal', ({ action, id, url, data, audioDelayMs }) => {
        if (id !== '0') return
        if (action === 'start') {
          assert.equal(audioDelayMs,120)
          assert(destinations.includes(url))
          starts.push(url)
          const proc = (sender = launch([
            '-progress',
            'pipe:1',
            '-analyzeduration',
            '300000',
            '-f',
            'webm',
            '-i',
            'pipe:0',
            '-vf',
            'scale=480:270',
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            '-tune',
            'zerolatency',
            '-g',
            '24',
            '-af',
            'aresample=48000:async=1000,asetpts=STARTPTS+N/SR/TB,adelay=120:all=1',
            '-ar',
            '48000',
            '-b:a',
            '160k',
            '-c:a',
            'aac',
            '-f',
            'flv',
            url,
          ]))
          proc.stdout.on('data', (d) => {
            if (sender === proc && /frame=\s*[1-9]/.test(d.toString()))
              signal('sending')
          })
          proc.on('exit', () => {
            if (sender === proc) {
              sender = null
              signal('failed')
            }
          })
          signal('ready')
        } else if (action === 'chunk' && sender) {
          const proc = sender
          proc.stdin.write(Buffer.from(data, 'base64'), (err) => {
            if (!err && sender === proc) signal('ack')
          })
        } else if (action === 'stop' && sender) {
          const proc = sender
          sender = null
          proc.once('exit', () => signal('stopped'))
          proc.stdin.end()
        }
      })
      await run('native.postMessage=sendLocal;P.fps=24;go([0])')
      await p.waitForSelector('#confirmDialog[open]')
      await p.click('#confirmOk')
      await p.waitForFunction("targets[0].status==='Sending'")
      listeners[0].kill()
      await p.waitForFunction(
        "active.get('0')?.policy?.usingBackup&&targets[0].status==='Sending'",
        null,
        { timeout: 65000 },
      )
      await run('monitorPanel()')
      await p.waitForTimeout(1700)
      await run("stop('0')")
      await p.waitForFunction("!active.has('0')")
      if (listeners[1].exitCode === null)
        await new Promise((resolve) => listeners[1].once('exit', resolve))
      assert.deepEqual(starts, [
        destinations[0],
        destinations[0],
        destinations[1],
      ])
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-xerror',
        '-i',
        temp + '/1.flv',
        '-f',
        'null',
        '-',
      ])
      const audio = execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-select_streams',
          'a:0',
          '-show_entries',
          'packet=dts_time',
          '-of',
          'csv=p=0',
          temp + '/1.flv',
        ],
        { encoding: 'utf8' },
      )
        .trim()
        .split('\n')
        .map(Number)
      assert(
        audio.length > 1 &&
          audio.every((t, i) => Number.isFinite(t) && (!i || t > audio[i - 1])),
      )
      console.log(audio.length, 'ordered backup audio packets')
      assert.deepEqual(errors, [])
      console.log(
        'Local RTMP interruption, primary retry and decoded backup passed',
      )
    } finally {
      for (const proc of procs) if (proc.exitCode === null) proc.kill('SIGKILL')
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
