'use strict'
const [kind, session] = location.search.slice(1).split('/')
const link = new BroadcastChannel(session + kind)
const mixer = kind === 'mixer'
const controls = document.querySelector('fieldset')
const statusLabel = document.querySelector('small')
document.querySelector('strong').textContent = mixer ? 'Audio mixer' : 'Scene cues'
document.querySelector('p').textContent = mixer
  ? 'Changes affect live audio. Master mute silences all buses.'
  : 'Select a scene for Preview. Take it to Program from the main switcher.'
let last = 0, version, lastNamesKey = '', sliderEditUntil = 0
function send(action, i, value) {
  if (!controls.disabled) link.postMessage({ action, i, value, revision:version })
}
function track(label,i) {
  const section = document.createElement('section')
  section.innerHTML = '<div><output></output><span></span><i><b></b></i><input type="range" min="0" max="150"></div><button></button>'
  section.querySelector('span').textContent = label
  const slider = section.querySelector('input')
  slider.setAttribute('aria-label', label)
  slider.oninput = () => {
    sliderEditUntil = Date.now() + 250
    send('level',i,+slider.value/100)
  }
  slider.onkeydown = () => { sliderEditUntil = Date.now() + 300 }
  const button = section.querySelector('button')
  button.onclick = () => send('mute',i,button.getAttribute('aria-pressed') !== 'true')
  controls.append(section)
  return section
}
link.onmessage = ({data}) => {
  last = Date.now()
  if (typeof data.light === 'boolean')
    document.body.classList.toggle('light', data.light)
  controls.disabled = !!data.locked
  statusLabel.textContent = data.locked ? 'Close studio dialog' : 'Connected'
  if (data.locked) return
  if (mixer) {
    data.tracks.forEach(({label,level,meter,muted},i) => {
      const section = controls.children[i] || track(label,i)
      const slider = section.querySelector('input')
      const editing =
        slider.matches(':active') ||
        (document.activeElement === slider && Date.now() < sliderEditUntil)
      if (!editing) slider.value = Math.round(level*100)
      section.querySelector('b').style.clipPath = meter || 'inset(100%)'
      section.querySelector('output').textContent = (level ? Math.round(20*Math.log10(level)) : '−∞') + ' dB'
      const button = section.querySelector('button')
      button.setAttribute('aria-pressed', String(muted))
      button.textContent = muted ? 'Unmute' : 'Mute'
    })
  } else if (data.names) {
    version = data.revision
    if (!data.names.length) {
      lastNamesKey = ''
      const note = document.createElement('p')
      note.textContent = 'No scenes in this show'
      controls.replaceChildren(note)
      return
    }
    const key = JSON.stringify(data.names)
    if (key !== lastNamesKey || controls.children.length !== data.names.length || controls.children[0]?.tagName !== 'BUTTON') {
      lastNamesKey = key
      controls.replaceChildren(...data.names.map((name,i) => {
        const button = document.createElement('button')
        button.onclick = () => send('cue',i)
        const text = document.createElement('span')
        text.className = 'label'
        text.textContent = (i+1) + '   ' + name
        const tally = document.createElement('small')
        button.append(text, tally)
        return button
      }))
    }
    data.names.forEach((_,i) => {
      const button = controls.children[i]
      const tally = button.querySelector('small')
      const pg = i === data.program, pv = i === data.preview
      button.className = pg ? 'pgm' : pv ? 'pvw' : ''
      tally.textContent = [pg && 'PGM',pv && 'PVW'].filter(Boolean).join(' · ')
    })
  }
}
function heartbeat() {
  if (Date.now() - last > 2500) {
    controls.disabled = true
    statusLabel.textContent = 'Waiting for studio'
  }
  link.postMessage({action:'hello',initial:!last})
}
heartbeat()
setInterval(heartbeat,1000)
