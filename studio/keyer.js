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
 uniform vec4 grade; // exposure, contrast, saturation, temperature
 uniform vec4 customKey; // sampled color and tolerance
 uniform float matte;
 uniform vec4 controls; // blue, threshold, feather, spill suppression
 varying vec2 uv;
 void main(){
  vec4 color=texture2D(image,uv);
  float alpha=color.a;
  if(controls.x>=0.0){
    vec3 rgb=controls.x>0.5?color.rbg:color.rgb;
    float other=max(rgb.r,rgb.b);
    if(customKey.w>=0.0){
      vec3 ref=customKey.rgb;
      vec3 a=color.rgb/max(0.08,dot(color.rgb,vec3(1.0)));
      vec3 b=ref/max(0.08,dot(ref,vec3(1.0)));
      float keep=smoothstep(customKey.w,customKey.w+controls.z,distance(a,b));
      alpha*=keep;
      vec3 axis=normalize(ref-vec3(dot(ref,vec3(0.333333)))+vec3(0.00001));
      color.rgb-=axis*max(0.0,dot(color.rgb,axis))*controls.w*(1.0-keep);
    }else{
      alpha*=1.0-smoothstep(controls.y,controls.y+controls.z,rgb.g-other);
      rgb.g=mix(rgb.g,min(rgb.g,other+0.045),controls.w);
      color.rgb=controls.x>0.5?rgb.rbg:rgb;
    }
  }
  if(matte>0.5){gl_FragColor=vec4(vec3(alpha),1.0);return;}
  vec3 adjusted=(color.rgb*grade.x-0.5)*grade.y+0.5;
  adjusted+=vec3(grade.w,0.0,-grade.w);
  color.rgb=clamp(mix(vec3(dot(adjusted,vec3(.2126,.7152,.0722))),adjusted,grade.z),0.0,1.0);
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
  const grade = gl.getUniformLocation(program, 'grade')
  const custom = gl.getUniformLocation(program, 'customKey')
  const matte = gl.getUniformLocation(program, 'matte')
  let previous,
    signature,
    uploadWidth = 0,
    uploadHeight = 0
  // A restored context has lost its linked program, buffers and texture.
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => {
    if (applyKey === processFrame) applyKey = undefined
  })
  function processFrame(source, w, h, scene = {}) {
    if (gl.isContextLost()) return source
    const params = [
      scene.green === false ? -1 : scene.blueKey ? 1 : 0,
      (scene.keyThreshold ?? 55) / 1000,
      Math.max(1, scene.keyFeather ?? 265) / 1000,
      (scene.keySpill ?? 100) / 100,
    ]
    // The shader has a single output texture. Only consecutive consumers
    // of this exact source in the same render tick can reuse its pixels.
    const look = scene.look
    const correction = look
      ? [
          2 ** (look.exposure / 100),
          look.contrast / 100,
          look.saturation / 100,
          look.warmth / 500,
        ]
      : [1, 1, 1, 0]
    const sample =
      look?.key === 3
        ? [1, 3, 5]
            .map((n) => parseInt(look.color.slice(n, n + 2), 16) / 255)
            .concat(look.threshold / 1000)
        : [0, 0, 0, -1]
    const key = [
      last,
      w,
      h,
      ...params,
      ...correction,
      ...sample,
      scene.matte,
    ].join(':')
    if (previous === source && signature === key) return canvas
    gl.uniform4fv(controls, params)
    gl.uniform4fv(grade, correction)
    gl.uniform4fv(custom, sample)
    gl.uniform1f(matte, scene.matte ? 1 : 0)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    // Keep the same GPU allocation for successive frames of the same size.
    if (uploadWidth === w && uploadHeight === h)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      )
    else {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      )
      uploadWidth = w
      uploadHeight = h
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    signature = key
    previous = source
    return canvas
  }
  return processFrame
}
