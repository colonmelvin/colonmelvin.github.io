import { COLUMNS, country, ranges } from "./terrain.js";
import { fbmTile } from "./tile.js";
// Four passes: the sky, the ranges, the water, and the crowd as instanced quads.
// The crowd is uploaded back to front in two groups, so stars sit behind the
// mountains while the session plays in front and is mirrored in calm water.
export const STRIDE = 16;
// Heights, one row for each: two far ranges, the mountain, and the ground left
// by a day of buying and by a day of selling. The mountain is redrawn as the
// camera backs away from it.
const ROWS = 5,
  MOUNTAIN = 2;

const quad = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const skyFrag = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr, uHorizon, uStorm, uNight, uTime, uWind, uGlow, uFlash, uDisc;
uniform vec3 uTop, uMid, uLow, uCloud, uSunCol, uSun;
uniform sampler2D uNoise;
out vec4 o;
float n(vec2 p){ return texture(uNoise, p).r; }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = gl_FragCoord.xy / uDpr; p.y = uRes.y - p.y;
  vec2 uv = p / uRes; float t = uv.y / uHorizon;
  vec3 c = mix(uTop, uMid, smoothstep(0., .66, t));
  c = mix(c, uLow, smoothstep(.45, 1.04, t));
  vec2 q = vec2(uv.x * min(1.9, uRes.x / uRes.y), uv.y);
  // Light around the sun. No rays.
  float d = length(p - uSun.xy) / uSun.z;
  c = mix(c, uSunCol, uGlow * (.62 * exp(-d * .9) + .2 * exp(-d * .28)));
  vec3 face = mix(uSunCol, vec3(1., .99, .93), .55);
  face *= 1. - uNight * .16 * smoothstep(.42, .62, n((p - uSun.xy) / uSun.z * .11 + .4));
  c = mix(c, face, uDisc * smoothstep(1., 1. - 2.5 / uSun.z, d));
  // Calm air lies in long flat bands. The same air folds over itself in a storm.
  vec2 w = vec2(uWind, 0.);
  float fold = n(q * vec2(.34, .6) + w * .5 + 3.1) - .5;
  vec2 s = q * mix(vec2(.24, 1.25), vec2(.42, .92), uStorm) + w + fold * vec2(.16, .42) * (.35 + 1.5 * uStorm);
  float m = n(s) * .62 + n(s * 2.3 + w * .7 + .37) * .26 + n(s * 5.1 + w * 1.3) * .12;
  float band = smoothstep(1.02, .1, t);
  float calm = smoothstep(.5, .78, m) * band * (1. - uStorm);
  c = mix(c, mix(uLow, vec3(1.), .45), calm * .5 * (1. - uNight * .93));
  float dark = smoothstep(.33, .74, m);
  float lit = smoothstep(.5, .66, m) - smoothstep(.64, .84, m);
  c = mix(c, uCloud, dark * uStorm * .92 * smoothstep(1.12, .25, t));
  c += uSunCol * lit * uStorm * .11 * smoothstep(0., .8, t);
  c += uFlash * vec3(.34, .38, .5) * (.25 + .9 * lit + .5 * (1. - dark)) * smoothstep(1.1, .1, t);
  // Rain, on a slant, only while price is running.
  vec2 r = vec2(p.x + p.y * .22, p.y);
  float k = floor(r.x / 5.);
  float fall = fract(r.y / (190. + 160. * h(vec2(k, 4.))) - uTime * (1.7 + h(vec2(k, 9.))) + h(vec2(k, 1.)));
  float streak = smoothstep(.86, 1., fall) * smoothstep(.6, .0, abs(fract(r.x / 5.) - .5) * 2.) * step(.52, h(vec2(k, 2.)));
  c += streak * uStorm * uStorm * .15;
  // Printed grain, plus enough noise to stop the gradient from banding.
  float g = h(floor(gl_FragCoord.xy / max(1., uDpr * .75)) + .5) - .5;
  c *= 1. + g * .045;
  o = vec4(c, 1.);
}`;

const rangeFrag = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uRes; uniform float uDpr, uWind, uHaze;
uniform vec4 uLayer[${ROWS}];
uniform vec4 uView[${ROWS}];
uniform vec3 uFar, uNear, uMist;
uniform sampler2D uHeights, uNoise;
out vec4 o;
float h1(float p){ return fract(sin(p * 91.3458) * 47453.5453); }
float height(float u, int k){
  float x = clamp(u, 0., 1.) * ${COLUMNS - 1}.;
  int i = int(floor(x));
  return mix(texelFetch(uHeights, ivec2(i, k), 0).r, texelFetch(uHeights, ivec2(min(i + 1, ${COLUMNS - 1}), k), 0).r, fract(x));
}
void main(){
  vec2 p = gl_FragCoord.xy / uDpr; p.y = uRes.y - p.y;
  vec4 acc = vec4(0.);
  // layer = (base px, height px, tree px, opacity), view = (zoom, shift, depth 0..1, bar pitch px)
  for (int k = 0; k < ${ROWS}; k++) {
    vec4 L = uLayer[k], V = uView[k];
    if (L.w < .004) continue;
    float u = (p.x / uRes.x - .5) * V.x + .5 + V.y;
    float crest = L.x - L.y * height(u, k);
    float inside = smoothstep(-.6, .6, p.y - crest);
    if (L.z > .5) {
      // The trees are price bars: one stroke per column, as tall as that bar's range.
      float wx = p.x + V.y * uRes.x / V.x, c = floor(wx / V.w), f = fract(wx / V.w);
      float cu = ((((c + .5) * V.w - V.y * uRes.x / V.x) / uRes.x) - .5) * V.x + .5 + V.y;
      float foot = L.x - L.y * height(cu, k);
      float grove = smoothstep(.36, .68, texture(uNoise, vec2(c * .0061 * V.w + float(k) * .31, .13 + float(k) * .17)).r);
      float tall = L.z * (.18 + .82 * h1(c + float(k) * 77.)) * (.25 + .95 * grove);
      float up = foot - p.y;
      float width = mix(.5, .1, clamp(up / max(tall, 1.), 0., 1.));
      float px = .6 / V.w;
      float bar = smoothstep(px, -px, abs(f - .5) - width) * step(up, tall);
      inside = max(inside, bar * step(-2., up));
    }
    vec3 col = mix(uFar, uNear, V.z);
    // Mist settles at one height, whatever the skyline does above it.
    float below = max(0., p.y - (L.x - L.y * .78)) / (uRes.y * .22);
    float drift = texture(uNoise, vec2(p.x / uRes.x * .5 + uWind * (.6 + V.z) + float(k) * .37, p.y / uRes.y * 1.4 + float(k) * .21)).r;
    float mist = smoothstep(.05, 1., below) * (1. - V.z) * uHaze * (.35 + 1.1 * drift);
    col = mix(col, uMist, clamp(mist, 0., .88));
    float a = inside * L.w;
    acc = vec4(col * a, a) + acc * (1. - a);
  }
  float g = h1(dot(floor(gl_FragCoord.xy), vec2(.0137, .7311))) - .5;
  acc.rgb *= 1. + g * .04;
  o = acc;
}`;

const seaFrag = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uRes; uniform float uDpr, uTime, uWind, uSea, uSwell, uDisc;
uniform vec3 uDeep, uShallow, uFoam, uSunCol, uSun, uFar, uNear;
uniform vec4 uLayer[${ROWS}];
uniform vec4 uView[${ROWS}];
uniform sampler2D uHeights, uNoise;
out vec4 o;
float n(vec2 p){ return texture(uNoise, p).r; }
float h1(float p){ return fract(sin(p * 91.3458) * 47453.5453); }
float height(float u, int k){
  float x = clamp(u, 0., 1.) * ${COLUMNS - 1}.;
  int i = int(floor(x));
  return mix(texelFetch(uHeights, ivec2(i, k), 0).r, texelFetch(uHeights, ivec2(min(i + 1, ${COLUMNS - 1}), k), 0).r, fract(x));
}
void main(){
  vec2 p = gl_FragCoord.xy / uDpr; p.y = uRes.y - p.y;
  if (p.y < uSea - uSwell * uRes.y * .3 - 3.) { o = vec4(0.); return; }
  vec4 acc = vec4(0.);
  vec3 calm;
  float z = clamp((p.y - uSea) / (uRes.y - uSea), 0., 1.);
  {
    // Still water: long ripples that open up toward the viewer.
    float far = 1. / (z + .07);
    vec2 q = vec2((p.x / uRes.x - .5) * far * .16 * uRes.x / uRes.y, far * .62);
    float rip = n(q + vec2(uWind * .8, uTime * .012)) * .6 + n(q * 2.7 + vec2(-uWind, uTime * .021)) * .4;
    vec3 c = mix(uShallow, uDeep, smoothstep(-.05, .82, z + (rip - .5) * .55));
    float my = uSea - (p.y - uSea) * 1.55 - (rip - .5) * 90. * z, still = 1. - clamp(uSwell * 2.2, 0., 1.);
    for (int k = 0; k < ${ROWS}; k++) {
      vec4 L = uLayer[k], V = uView[k];
      if (L.w < .004) continue;
      float u = ((p.x + (rip - .5) * 16. * z) / uRes.x - .5) * V.x + .5 + V.y;
      float crest = L.x - L.y * height(u, k) - L.z * .5;
      c = mix(c, mix(mix(uFar, uNear, V.z), uDeep, .3), smoothstep(-2., 2., my - crest) * L.w * (.75 - .55 * z) * mix(.35, 1., still));
    }
    float lane = (p.x - uSun.x) / (uSun.z * (.55 + 2.4 * z));
    float spark = smoothstep(.5 + .1 * abs(lane), .6 + .1 * abs(lane), rip);
    c = mix(c, uSunCol, exp(-lane * lane) * (.12 + .88 * spark) * uDisc * .8);
    c = mix(c, uShallow, smoothstep(.57, .66, rip) * .26 * (1. - z * .4));
    float a = smoothstep(-.6, .6, p.y - uSea);
    calm = c;
    acc = vec4(c * a, a);
  }
  // Then it stands up: ranks of waves with torn crests.
  // They rise out of the still water and take its colour with them, so nothing
  // has to fade in over the top.
  float up = smoothstep(.03, .34, uSwell);
  if (uSwell > .004) for (int k = 0; k < 5; k++) {
    float f = float(k) / 4.;
    float base = mix(uSea + 3., uRes.y * 1.04, pow(f, 1.2));
    float amp = uSwell * min(uRes.y, uRes.x * 1.25) * mix(.05, .27, f), lam = min(uRes.y, uRes.x * 1.15) * mix(.2, .78, f);
    float x = p.x + uTime * lam * mix(.2, .3, f) + f * 977.;
    float th = x / lam * 6.2832 + (n(vec2(x / lam * .09, f * .37 + uTime * .006)) - .5) * 7.;
    // Crests pinch and lean the way the wind is going.
    float cusp = pow(1. - abs(sin(th * .5 + .34 * uSwell * cos(th))), 1.55);
    float wave = mix(.5 + .5 * cos(th), cusp, smoothstep(.15, .7, uSwell));
    float set = .3 + 1.25 * n(vec2(x / lam * .19 + .4, .71 - f * .23));
    float crest = base - amp * wave * set - uSwell * 5. * (n(vec2(x / lam * 1.7, f)) - .5);
    float below = p.y - crest, d = below / (amp + 2.);
    float a = smoothstep(-.7, .7, below);
    if (a <= 0.) continue;
    float grain = n(vec2(x / lam * .9, below / lam * 1.6 + f * .6));
    vec3 c = mix(mix(uShallow, uDeep, .42 + .3 * f), uDeep * (1. - .3 * f), smoothstep(0., 1.05, d + (grain - .5) * .5));
    // Foam breaks into smaller fingers of itself on the way down.
    float reach = (.05 + .62 * pow(n(vec2(x / lam * 1.3, .2 + f)), 1.6) + .3 * pow(n(vec2(x / lam * 5.1, .6 + f)), 2.)) * smoothstep(.3, .95, wave) * smoothstep(.12, .75, uSwell);
    float foam = smoothstep(reach, reach * .55, d) * step(.004, reach);
    foam = max(foam, smoothstep(2.6, .6, below) * .55);
    float vein = smoothstep(.045, .0, abs(n(vec2(x / lam * .8 + d * .2, d * .33 + f)) - .52)) * smoothstep(1.1, .2, d) * uSwell * .32;
    c = mix(c, uFoam, clamp(foam * (.55 + .4 * f) + vein, 0., 1.));
    c = mix(calm, c, up);
    acc = vec4(c * a, a) + acc * (1. - a);
  }
  float g = h1(dot(floor(gl_FragCoord.xy), vec2(.0137, .7311))) - .5;
  acc.rgb *= 1. + g * .04;
  o = acc;
}`;

const seedVert = `#version 300 es
in vec2 a;
in vec4 i0; in vec4 i1; in vec4 i2; in vec4 i3;
precision highp float;
uniform vec2 uRes, uShift, uMirror; uniform float uDpr, uTime;
out vec2 v; flat out vec4 col, edge; flat out vec4 shape;
void main(){
  // i0 = x, y, half length, half width. i1 = angle, kind, alpha, sheen.
  vec2 pad = i0.zw + 1.5 / uDpr;
  vec2 q = a * pad; v = q / max(i0.zw, vec2(.01));
  float c = cos(i1.x), s = sin(i1.x);
  vec2 p = i0.xy + uShift + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  float seen = 1.;
  if (uMirror.y > 0.) {
    // In calm water: upside down, shortened, and never quite still.
    float deep = max(0., uMirror.x - p.y) * .52;
    seen = uMirror.y * step(p.y, uMirror.x + 1.) * smoothstep(uRes.y - uMirror.x, 0., deep);
    p = vec2(p.x + sin(deep * .16 + uTime * 1.7) * (1. + deep * .02), uMirror.x + deep);
  }
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
  col = i2; edge = i3; shape = vec4(i1.y, i1.z * seen, i1.w, i0.w * uDpr);
}`;

const seedFrag = `#version 300 es
precision highp float;
uniform float uDpr;
in vec2 v; flat in vec4 col, edge; flat in vec4 shape;
out vec4 o;
void main(){
  float px = shape.w, kind = shape.x, x = v.x, y = v.y, a = 0.; vec3 c = col.rgb;
  float aa = .9 / max(px, .5);
  if (kind < .5) {
    // A striped seed, blunt outside and pointed toward the middle of the head.
    float w = pow(max(0., 1. - x * x), .58) * (1. + .3 * x) / 1.12;
    float d = abs(y) - w;
    a = smoothstep(aa, -aa, d);
    float body = clamp(-d / max(w, .05), 0., 1.);
    float big = smoothstep(5., 16., px);
    c = mix(edge.rgb, c, smoothstep(.0, mix(.5, .2, big), body));
    float stripe = smoothstep(.55, .85, sin(y / max(w, .1) * 7.6 + 1.6) * .5 + .5);
    c = mix(c, edge.rgb, stripe * big * .75);
    float light = exp(-pow((y + .34 * w) / .3, 2.) - pow((x - .1) / .62, 2.));
    c = mix(c, vec3(1., .96, .8), light * (.18 + .5 * shape.z));
  } else if (kind < 1.5) {
    // A ray floret: ribbed, folded once along its length.
    float u = clamp(x * .5 + .5, 0., 1.);
    float w = pow(max(0., sin(3.14159 * pow(u, .66))), .8) * (1. - .12 * u);
    w = max(w, .1 * (1. - smoothstep(0., .2, u)));
    float d = abs(y) - w;
    a = smoothstep(aa, -aa, d) * step(abs(x), 1.);
    float s = y / max(w, .04);
    c = mix(edge.rgb, c, smoothstep(-.05, .62, u));
    c *= 1. - .2 * smoothstep(-.04, .1, s) * (1. - .5 * u);
    c = mix(c, c * .82, (.5 + .5 * sin(s * 13. + u * 2.)) * .55 * (1. - u * .4));
    c = mix(c, edge.rgb, smoothstep(-2.6 * aa / max(w, .06), 0., abs(s) - 1.) * .75);
    c = mix(c, vec3(1., .97, .74), shape.z * smoothstep(.3, 1., u) * .5);
  } else if (kind < 2.5) {
    float d = length(v);
    float core = smoothstep(.24, .1, d);
    a = core + exp(-d * d * 5.) * .42 * smoothstep(1., .6, d);
    c = mix(col.rgb, vec3(1., .98, .88), core);
  } else if (kind > 5.5) {
    // Light, which only ever adds.
    a = pow(max(0., 1. - length(v)), 1.7);
  } else if (kind > 4.5) {
    // A candle: straight sides, crisp edges.
    vec2 e = (1. - abs(v)) / max(fwidth(v), vec2(1e-4));
    float m = min(e.x, e.y);
    a = clamp(m + .5, 0., 1.);
    c = mix(edge.rgb, c, clamp(m - shape.z * uDpr + .5, 0., 1.));
  } else if (kind > 3.5) {
    // A bird from above: the wings go forward to the wrist and sweep back to a
    // point, and the beat carries the tips.
    float w = abs(y), beat = shape.z;
    float lead = .34 + .3 * smoothstep(0., .42, w) - 1.5 * pow(max(0., w - .4), 1.25) - beat * .34 * w * w;
    float chord = mix(.62, .02, pow(w, .72));
    float wing = max(x - lead, lead - chord - x);
    float torso = length(vec2((x - .08) / .86, y / .15)) - 1.;
    float tail = max(abs(y) - .05 - .16 * clamp((-.42 - x) / .56, 0., 1.), max(x + .3, -.98 - x));
    a = smoothstep(fwidth(wing), -fwidth(wing) * .4, wing) * step(w, 1.);
    a = max(a, smoothstep(fwidth(torso), -fwidth(torso) * .4, torso));
    a = max(a, smoothstep(fwidth(tail), -fwidth(tail) * .4, tail));
    c = mix(c, edge.rgb, smoothstep(.1, .9, w) * .35);
  } else {
    float d = length(v);
    a = smoothstep(1., 1. - 2. * aa, d);
    c = mix(col.rgb, edge.rgb, smoothstep(.2, 1., d));
  }
  a *= shape.y;
  o = vec4(c * a, kind > 5.5 ? 0. : a);
}`;

export function createStage(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      gl.attachShader(p, s);
    }
    ["a", "i0", "i1", "i2", "i3"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name;
      at[name.replace("[0]", "")] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }
  const sky = program(quad, skyFrag),
    hills = program(quad, rangeFrag),
    water = program(quad, seaFrag),
    seeds = program(seedVert, seedFrag);

  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const flatVao = gl.createVertexArray();
  gl.bindVertexArray(flatVao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const seedVao = gl.createVertexArray(),
    seedBuf = gl.createBuffer();
  gl.bindVertexArray(seedVao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
  function pointers(first) {
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, first * STRIDE * 4 + i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
  }
  pointers(0);

  // Texture 0: tiling noise. Texture 1: heights, one row for each range.
  const noise = fbmTile(256);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const data = new Float32Array(COLUMNS * ROWS);
  [...ranges, new Float32Array(COLUMNS), country(1), country(-1)].forEach((r, k) => data.set(r, k * COLUMNS));
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, COLUMNS, ROWS, 0, gl.RED, gl.FLOAT, data);
  for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
  for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let W = 1,
    H = 1,
    D = 1,
    capacity = 0;
  const set = (at, name, v) => {
    const u = at[name];
    if (u === undefined) return;
    if (typeof v === "number") gl.uniform1f(u, v);
    else if (v.length === 2) gl.uniform2fv(u, v);
    else if (v.length === 3) gl.uniform3fv(u, v);
    else gl.uniform4fv(u, v);
  };

  return {
    resize(w, h, d) {
      W = w;
      H = h;
      D = d;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    // The mountain as it stands on the screen at this moment, column by column.
    skyline(row) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, MOUNTAIN, COLUMNS, 1, gl.RED, gl.FLOAT, row);
    },
    draw({ sky: S, hills: R, sea, seeds: buf, behind, count, shift, mirror, time }) {
      const flat = (prog, u) => {
        gl.useProgram(prog.p);
        gl.bindVertexArray(flatVao);
        set(prog.at, "uRes", [W, H]);
        set(prog.at, "uDpr", canvas.width / W);
        gl.uniform1i(prog.at.uNoise, 0);
        if (prog.at.uHeights) gl.uniform1i(prog.at.uHeights, 1);
        for (const k in u) set(prog.at, k, u[k]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      const group = (first, n, reflect = [0, 0]) => {
        if (n < 1) return;
        gl.useProgram(seeds.p);
        gl.bindVertexArray(seedVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
        pointers(first);
        set(seeds.at, "uRes", [W, H]);
        set(seeds.at, "uShift", shift);
        set(seeds.at, "uMirror", reflect);
        set(seeds.at, "uTime", time);
        set(seeds.at, "uDpr", canvas.width / W);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      };
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
      if (capacity < buf.length) {
        gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
        capacity = buf.length;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, count * STRIDE);
      flat(sky, S);
      group(0, behind);
      flat(hills, R);
      flat(water, sea);
      if (mirror[1] > 0.01) group(behind, count - behind, mirror);
      group(behind, count - behind);
    },
    lost: () => gl.isContextLost(),
  };
}
