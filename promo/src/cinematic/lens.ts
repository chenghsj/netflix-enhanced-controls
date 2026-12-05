import { clamp, mix, type Setup } from './edit'

// Intersect each camera ray with the tilted viewport. Mipmapped sampling widens
// continuously with optical depth, keeping the sharp strip on the selected row.
const vertex = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform vec2 screen, sheet, focus, anchor;
uniform vec3 bx, by;
uniform float mag, density, aperture, tick, blend, keySide;
uniform sampler2D plateA, plateB;
out vec4 pixel;

float roundedBox(vec2 p, vec2 halfSize, float r) {
  vec2 d = abs(p) - halfSize + r;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r;
}
float grain(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * .1031 + fract(tick*.0381));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z) - .5;
}
void main() {
  vec2 xy = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y) / screen * vec2(1920.,1080.);
  vec2 delta = xy - anchor;
  vec3 n = cross(bx, by);
  const float lens = 1350.;
  vec3 ray = vec3(delta, -lens);
  float travel = -lens*n.z/dot(n, ray);
  vec3 hit = vec3(0.,0.,lens) + ray*travel;
  vec2 st = focus + vec2(dot(hit,bx),dot(hit,by)) / mag;
  vec2 centered = st - sheet*.5;
  float edge = roundedBox(centered, sheet*.5, 10.);
  float under = roundedBox(centered - vec2(3.,12.), sheet*.5, 10.);
  float shadow = .13 * (1.-smoothstep(-4.,38.,under)) + .075*(1.-smoothstep(-1.,6.,edge-2.));
  vec3 ground = vec3(.918,.906,.882)*(1.-shadow);
  float coc = min(19., max(0.,abs(hit.z)-28.) * aperture);
  float footprint = max(density / mag, .55);
  float level = log2(max(1.,footprint * (1. + coc*1.35)));
  vec2 uv = clamp(st / sheet, vec2(0.), vec2(1.));
  vec3 ink = mix(textureLod(plateA,uv,level).rgb,textureLod(plateB,uv,level).rgb,blend);
  vec2 light = (st - focus - vec2(keySide*32.,-12.))*mag / vec2(1060.,590.);
  ink *= .982 - .088*smoothstep(.1,1.65,length(light));
  float alpha = travel <= 0. ? 0. : 1.-smoothstep(-(.8+coc*.38)/mag,(.8+coc*.38)/mag,edge);
  vec3 rgb = mix(ground, ink, alpha);
  float vignette = smoothstep(.47,1.02,length((xy/vec2(1920.,1080.)-.5)*vec2(1.05,1.)));
  pixel = vec4(rgb * (1.-.034*vignette) + grain(gl_FragCoord.xy)*.010, 1.);
}`

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(String(gl.getShaderInfoLog(shader)))
  return shader
}

export async function createLens(canvas: HTMLCanvasElement, shot: Setup, url: (name: string) => string) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true })
  if (!gl) throw new Error('The cinematic lens needs WebGL 2.')
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = compile(gl, type, source)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(program)))
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const textures = await Promise.all(
    shot.plates.map(async (plate) => {
      const image = new Image()
      image.src = url(plate.name)
      await image.decode()
      const texture = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
      return texture
    }),
  )
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.uniform2f(uniform('screen'), canvas.width, canvas.height)
  gl.uniform2f(uniform('sheet'), ...shot.size)
  gl.uniform1f(uniform('density'), 3)
  gl.uniform1f(uniform('keySide'), Math.sign(shot.roll))
  gl.uniform1f(uniform('aperture'), shot.scale > 4 ? 0.053 : 0.038)
  gl.uniform1i(uniform('plateA'), 0)
  gl.uniform1i(uniform('plateB'), 1)
  const rad = Math.PI / 180

  const expose = (seconds: number) => {
    const t = clamp(seconds / (shot.end - shot.start))
    const pitch = (shot.pitch + t) * rad,
      roll = (shot.roll + 1.2 * t) * rad,
      yaw = shot.yaw * rad
    const cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      cr = Math.cos(roll),
      sr = Math.sin(roll)
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw)
    gl.uniform3f(uniform('bx'), cy * cr, cp * sr + sp * sy * cr, sp * sr - cp * sy * cr)
    gl.uniform3f(uniform('by'), -cy * sr, cp * cr - sp * sy * sr, sp * cr + cp * sy * sr)
    gl.uniform2f(uniform('anchor'), shot.aim[0] * 1920, shot.aim[1] * 1080)
    gl.uniform2f(
      uniform('focus'),
      mix(shot.focus[0][0], shot.focus[1][0], t),
      mix(shot.focus[0][1], shot.focus[1][1], t),
    )
    gl.uniform1f(uniform('mag'), shot.scale * (1 + 0.045 * t))
    gl.uniform1f(uniform('tick'), Math.floor((shot.start + seconds) * 60))
    const index = Math.max(
      0,
      shot.plates.findLastIndex((p) => seconds >= p.at),
    )
    const change = shot.plates[index]
    const progress = change.dissolve ? clamp((seconds - change.at) / change.dissolve) : 1
    gl.uniform1f(uniform('blend'), progress)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, textures[Math.max(0, index - 1)])
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, textures[index])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return {
    render(seconds: number, fps: number) {
      const count = canvas.width <= 960 ? 2 : 4
      gl.enable(gl.BLEND)
      for (let sample = 0; sample < count; sample++) {
        gl.blendColor(0, 0, 0, 1 / (sample + 1))
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
        expose(Math.max(0, seconds - ((count - 1 - sample) * 0.5) / ((count - 1) * fps)))
      }
    },
    dispose() {
      for (const texture of textures) gl.deleteTexture(texture)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
