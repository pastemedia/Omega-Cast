'use strict'
// Share one shader across preview, program, thumbnails and output canvases.
let applyKey
function createKeyer() {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  })
  if (!gl) return null
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  attach(
    gl.VERTEX_SHADER,
    `
 attribute vec2 position;
 varying vec2 uv;
 void main() {
   gl_Position=vec4(position,0.0,1.0);
   uv=vec2(0.5+position.x*0.5,0.5-position.y*0.5);
 }`,
  )
  attach(
    gl.FRAGMENT_SHADER,
    `
 precision mediump float;
 uniform sampler2D image;
 uniform vec4 controls; // blue, threshold, feather, spill suppression
 varying vec2 uv;
 void main(){
  vec4 color=texture2D(image,uv);
  vec3 rgb=controls.x>0.5?color.rbg:color.rgb;
  float other=max(rgb.r,rgb.b);
  float diff=rgb.g-other;
  float alpha=color.a*(1.0-smoothstep(controls.y,controls.y+controls.z,diff));
  rgb.g=mix(rgb.g,min(rgb.g,other+0.045),controls.w);
  color.rgb=controls.x>0.5?rgb.rbg:rgb;
  gl_FragColor=vec4(color.rgb*alpha,alpha);
 }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  )
  const index = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(index)
  gl.vertexAttribPointer(index, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE)
  const controls = gl.getUniformLocation(program, 'controls')
  let previous, signature
  return (source, w, h, scene = {}) => {
    if (gl.isContextLost()) return source
    const params = [
      scene.blueKey ? 1 : 0,
      (scene.keyThreshold ?? 55) / 1000,
      Math.max(1, scene.keyFeather ?? 265) / 1000,
      (scene.keySpill ?? 100) / 100,
    ]
    // The shader has a single output texture. Only consecutive consumers
    // of this exact source in the same render tick can reuse its pixels.
    const key = [last, w, h, ...params].join(':')
    if (previous === source && signature === key) return canvas
    gl.uniform4fv(controls, params)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    signature = key
    previous = source
    return canvas
  }
}
