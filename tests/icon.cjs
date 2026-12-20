;(async () => {
  let b = await require('playwright').chromium.launch({
    executablePath: '/usr/bin/chromium',
  })
  let p = await b.newPage({ viewport: { width: 1024, height: 1024 } })
  await p.setContent(
    '<style>body{margin:0}</style>' +
      require('fs').readFileSync('studio/assets/cast.svg', 'utf8'),
  )
  await p.screenshot({ path: 'studio/assets/cast.png', omitBackground: true })
  await b.close()
})()
