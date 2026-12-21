'use strict'

// No hardware starts from saved project data. Each connection is operator-owned.
const hardwareRoutes = new Map()
const hardwareModes = [25, 29, 30, 50, 59, 60]
const hardwareTitles = {
  ndiIn: 'NDI input', ndiOut: 'NDI Program',
  sdiIn: 'SDI input', sdiOut: 'SDI Program',
}
let hardwareDevices = [], hardwareScanning = false, hardwareError = ''
function devicesFor(id) {
  const prefix = id.slice(0,3).toUpperCase() + '\t'
  return hardwareDevices.filter(s => s.startsWith(prefix)).map(s => s.slice(4))
}
function hardwarePanel() {
  const selections = new Map([...document.querySelectorAll('#hardwareDesk select')].map(el=>[el.id,el.selectedOptions[0]?.text]))
  const rows = Object.entries(hardwareTitles).map(([id,title]) => {
    const current = hardwareRoutes.get(id)
    const input = id.endsWith('In'), devices = devicesFor(id)
    const choice = id === 'ndiOut' ? '<p>Omega Cast Program · LAN</p>'
      : devices.length ? select('Device',id+'Device',devices,0) : '<p>No devices found</p>'
    const controls = current
      ? '<p>' + esc(current.name || 'Omega Cast Program') + ' · ' + current.rateLabel +
        '</p><small id="'+id+'Status"></small><div class="row">' +
        (!input && current.flag ? btn(current.flag[5]?'Resume':'Blackout',"hardwareBlack('"+id+"')") : '') +
        btn('Stop',"stopHardware('"+id+"')") + '</div>' + embeddedControls(id,current)
      : choice + (devices.length || id==='ndiOut'
        ? (id==='ndiIn' ? '' : select('1080p',id+'Rate',['25','29.97','30','50','59.94','60'],P.fps===60?5:2)) +
          btn(input?'Connect':'Send Program',"startHardware('"+id+"')",'blue') : '')
    return '<section><strong>'+title+'</strong>'+controls+'</section>'
  }).join('')
  const warnings = hardwareDevices.filter(s=>!s.startsWith('NDI\t')&&!s.startsWith('SDI\t'))
  modal('Native video · NDI & SDI',
    '<div id="hardwareDesk"><div class="row">'+
    btn(hardwareScanning?'Scanning…':'Scan devices','scanHardware()')+
    '<small>48 kHz stereo · Inputs follow Program via Screen audio · Outputs use Live A</small></div>'+
    '<p class="notice">'+esc([hardwareError,...warnings].filter(Boolean).join(' · '))+'</p>'+
    '<div class="hardwareGrid">'+rows+'</div>'+
    '<p>Positive sync delays audio up to 300 ms. Negative output sync delays video up to 100 ms in whole frames. Check a clap at the receiver. LED blackout is separate.</p></div>')
  for (const [id,label] of selections) {
    const opt = [...($(id)?.options || [])].find(o=>o.text===label)
    if (opt) opt.selected=true
  }
  hardwareStatus()
}
function refreshHardware() {
  if ($('hardwareDesk')) hardwarePanel()
  else hardwareStatus()
}
function scanHardware() {
  if (hardwareScanning || !native) return
  hardwareScanning = true
  hardwareError = ''
  post('hardwareScan')
  refreshHardware()
}
function startHardware(id) {
  if (!native || hardwareRoutes.has(id)) return
  const name = id==='ndiOut' ? '' : devicesFor(id)[$(id+'Device')?.value]
  const rate = $(id+'Rate')
  const fps = rate ? hardwareModes[rate.value] : 30
  if (name===undefined || !fps) return
  if (id==='sdiOut' && !confirm('Send Program video and Live A audio to '+name+'?')) return
  if (id==='ndiOut' && !confirm('Send Program video and Live A audio to NDI receivers on your network?')) return
  hardwareError = ''
  hardwareRoutes.set(id,{name,rateLabel:rate?'1080p'+rate.selectedOptions[0].text:'Auto'})
  post('hardwareOpen',id,{name,fps})
  refreshHardware()
}
function stopHardware(id) {
  const route = hardwareRoutes.get(id)
  if (!route || route.stopping) return
  route.stopping = true
  post('hardwareStop',id)
}
function hardwareBlack(id) {
  const flag = hardwareRoutes.get(id)?.flag
  if (flag) flag[5] = flag[5] ? 0 : 1
  refreshHardware()
}
function hardwareReady(memory,id) {
  const r = hardwareRoutes.get(id)
  if (!r || r.memory || r.stopping || memory.byteLength!==64+1920*1080*4+audioRingSize*8) {
    native.releaseBuffer(memory)
    return stopHardware(id)
  }
  r.memory = memory
  r.flag = new Int32Array(memory,0,16)
  r.pixels = new Uint8ClampedArray(memory,64,1920*1080*4)
  if (id.endsWith('In')) {
    const existing = P.sources.findIndex((s,i)=>s.hardware===id && s.name===r.name && !media[i])
    r.i = existing<0 ? append({name:r.name,live:true,hardware:id,ndi:id==='ndiIn'}) : existing
    r.canvas = surface(1920,1080)
    r.image = new ImageData(1920,1080)
    r.m = media[r.i] = document.createElement('video')
    r.m.muted = true
    r.m.srcObject = r.canvas.captureStream(60)
    r.m.play().catch(()=>{ if(hardwareRoutes.get(id)===r) stopHardware(id) })
    render()
  }
  startEmbedded(r)
  refreshHardware()
}
function hardwareMissing(i) {
  const id = P.sources[i]?.hardware
  if (!id) return false
  const r = hardwareRoutes.get(id)
  return r?.i!==i || !r?.last || !!r.flag[4] || performance.now()-r.last>1500
}
function hardwareFrame(now) {
  if (!hardwareRoutes.size) return
  let picture
  for (const [id,r] of hardwareRoutes) {
    if (!r.flag || r.stopping) continue
    try {
      if (r.canvas) {
        if (media[r.i]!==r.m) { stopHardware(id); continue }
        if (r.flag[0]) {
          r.image.data.set(r.pixels)
          r.flag[0]=0
          r.canvas.getContext('2d').putImageData(r.image,0,0)
          r.last=now
          r.blank=false
        } else if (!r.blank && hardwareMissing(r.i)) {
          r.canvas.getContext('2d').fillRect(0,0,1920,1080)
          r.blank=true
        }
        receiveEmbedded(r)
      } else if (!r.flag[0] && !r.flag[5]) {
        picture ??= $('program').getContext('2d').getImageData(0,0,1920,1080).data
        r.pixels.set(picture)
        r.flag[0]=1
      }
    } catch { stopHardware(id); toast('Hardware video transfer failed') }
  }
}
function hardwareStatus() {
  const tally = $('hardwareTally')
  tally.hidden = !hardwareRoutes.size
  tally.textContent = [...new Set([...hardwareRoutes.keys()].map(id=>id.slice(0,3).toUpperCase()))].join(' · ')
  tally.classList.toggle('danger',[...hardwareRoutes.keys()].some(id=>id.endsWith('Out')))
  for (const [id,r] of hardwareRoutes) {
    const node=$(id+'Status'), h=r.flag
    if (h && !r.canvas) {
      if (h[2] !== r.count) { r.count=h[2]; r.changed=Date.now() }
      if (!r.stopping && Date.now()-r.changed>4000) {
        stopHardware(id)
        toast(hardwareTitles[id]+' stalled · stopping output')
      }
    }
    if (h && r.canvas) {
      if (h[14]!==r.beat) { r.beat=h[14]; r.beatAt=Date.now() }
      if (!r.stopping && Date.now()-r.beatAt>5000) {
        stopHardware(id)
        toast(hardwareTitles[id]+' worker stalled · reconnect after checking the device')
      }
    }
    if (!node) continue
    const state = !h?'Connecting…':r.canvas?(hardwareMissing(r.i)?'No signal':'Receiving'):
      h[5]?'Blackout':h[4]?'Waiting for Program':'Sending'
    node.textContent = state + (h?' · '+h[2]+' frames · '+h[3]+(r.canvas?' skipped':' repeated'):'') + embeddedStatus(r)
  }
}
setInterval(hardwareStatus,500)
native?.addEventListener('message',({data:d})=>{
  if (d.type==='hardwareList') {
    hardwareDevices=d.lines
    hardwareScanning=false
    refreshHardware()
  }
  if (d.type!=='hardwareClosed') return
  const r=hardwareRoutes.get(d.id)
  hardwareRoutes.delete(d.id)
  if (r) closeEmbedded(r)
  if (r?.m) {
    for (const [id,job] of active) if (job.iso===r.i) stop(id)
    r.m.srcObject.getTracks().forEach(t=>t.stop())
    if (media[r.i]===r.m) media[r.i]=null
    render()
  }
  if (r?.memory) native.releaseBuffer(r.memory)
  if (d.message) toast(hardwareError=d.message)
  refreshHardware()
})
