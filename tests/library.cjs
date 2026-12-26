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
      viewport: { width: 1440, height: 1300 },
      acceptDownloads: true,
    })
    p.setDefaultTimeout(30000)
    let errors = []
    p.on('pageerror', (e) => {
      console.log(e.message)
      errors.push(e)
    })
    p.on('dialog', (d) => d.accept())
    const route = (page) =>
      page.context().route('https://cast.local/**', (r) =>
        r.fulfill({
          path: path.join(
            process.cwd(),
            'studio',
            new URL(r.request().url()).pathname,
          ),
        }),
      )
    await route(p)
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    const fixture = path.join(
      require('os').tmpdir(),
      'omega-' + process.pid + '.webm',
    )
    const video = {
      name: 'Sunrise.webm',
      mimeType: 'video/webm',
      buffer:
        (require('child_process').execFileSync('ffmpeg', [
          '-loglevel',
          'error',
          '-f',
          'lavfi',
          '-i',
          'testsrc2=size=960x540:rate=24',
          '-t',
          '3',
          '-c:v',
          'libvpx',
          '-deadline',
          'realtime',
          '-f',
          'webm',
          fixture,
        ]),
        fs.readFileSync(fixture)),
    }
    fs.unlinkSync(fixture)
    await run('load(demo())')
    await p.setInputFiles('#files', video)
    await p.waitForFunction(() => media.at(-1)?.videoWidth === 960)
    await run(
      "window.idx=P.sources.length-1; P.scenes.at(-1).name='Opening'; library()",
    )
    await p.waitForTimeout(400)
    if (process.env.SHELF_IMAGE)
      await p.locator('#panel').screenshot({ path: process.env.SHELF_IMAGE })
    await p.fill('#search', 'opening sun')
    assert.equal(await p.locator('.shelfCard').count(), 1)
    await p.waitForFunction(
      () =>
        document
          .querySelector('[data-thumb]')
          .getContext('2d')
          .getImageData(90, 90, 1, 1).data[3] > 0,
    )
    await p.getByText('Inspect', { exact: true }).click()
    await p.waitForFunction(() => $('clipInspector')?.readyState >= 2)
    await run(
      "media[idx].pause(); window.before=media[idx].currentTime; $('scrubClip').value=1; $('scrubClip').oninput()",
    )
    await p.waitForFunction(() => $('clipInspector').currentTime >= 0.99)
    assert.equal(await run('media[idx].currentTime===before'), true)
    await p.getByText('Create proxy', { exact: true }).click()
    await p.waitForFunction(
      () =>
        $('content').textContent.includes('Muted review proxy') &&
        $('clipInspector').videoWidth === 640,
      null,
      { timeout: 12000 },
    )
    assert.equal(await run('media[idx].videoWidth'), 960)
    await run(
      'home(); window.pack=awaitable(); async function awaitable(){return buildPack(structuredClone(P))}',
    )
    assert.equal(
      await run(
        '(async()=>{const data=await pack;try{await readPack(new Blob([data.slice(0,-1),new Uint8Array([255])]))}catch(e){return e.message}})()',
      ),
      'Damaged media: Sunrise.webm',
    )
    await run(
      '(async()=>{window.old=P.sources[idx].key; await load(blank());window._unpack=unpackShow(await pack)})()',
    )
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await run('window._unpack')
    await p.waitForFunction(() => media[idx]?.videoWidth === 960)
    assert.equal(await run('P.sources[idx].key!==old'), true)
    await run(
      "(async()=>{const copy=structuredClone(P);copy.sources[idx].key='not-found'; copy.sources[idx].loop=false; await load(copy);library()})()",
    )
    await p.selectOption('#mediaFilter', '5')
    assert.equal(await p.locator('.shelfCard').count(), 1)
    assert.equal(
      await run("buildPack(P).then(()=>false,e=>e.message.includes('Relink'))"),
      true,
    )
    await run('pick(idx)')
    await p.setInputFiles('#files', video)
    await p.waitForFunction(() => media[idx]?.videoWidth === 960)
    assert.equal(await run('media[idx].loop'), false)
    assert.equal(await run('P.scenes.at(-1).src===idx'), true)
    const downloaded = p.waitForEvent('download')
    await run('packShow()')
    const file = await downloaded
    assert.match(file.suggestedFilename(), /\.ocpack$/)
    const fresh = await b.newPage()
    fresh.on('dialog', (d) => d.accept())
    fresh.on('pageerror', (e) => errors.push(e))
    await route(fresh)
    await fresh.goto('https://cast.local/index.html')
    const packPath = fixture + '.ocpack'
    await file.saveAs(packPath)
    await fresh.setInputFiles('#files', packPath)
    await fresh.waitForFunction(() => media.at(-1)?.videoWidth === 960)
    fs.unlinkSync(packPath)
    await fresh.reload()
    await fresh.waitForFunction(() => media.at(-1)?.videoWidth === 960)
    assert.equal(await fresh.evaluate(() => P.scenes.at(-1).name), 'Opening')
    console.log('Fresh profile package import and reload passed')
    assert.deepEqual(errors, [])
    console.log(
      'Library search, thumbnail, isolated scrub, proxy, portable show, corruption rejection and relink passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
