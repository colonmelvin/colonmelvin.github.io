import { COLUMNS, ranges } from "./terrain.js";
import { fbmTile } from "./tile.js";
// Three passes: the sky, the ranges, and every seed as one instanced quad.
// Seeds are uploaded back to front in two groups so the sun can set behind
// the mountains while the session plays in front of them.
export const STRIDE = 16;
// Third from the back: the mountain the story draws stroke by stroke.
export const DRAWN = 2;

const quad = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const skyFrag = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr, uHorizon, uStorm, uNight, uFlat, uTime, uWind, uGlow;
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
  float free = 1. - uFlat;
  // Light around the sun. No rays.
  float d = length(p - uSun.xy) / uSun.z;
  c = mix(c, uSunCol, uGlow * free * (.62 * exp(-d * .9) + .2 * exp(-d * .28)));
  // Calm air lies in long flat bands. The same air folds over itself in a storm.
  vec2 w = vec2(uWind, 0.);
  float fold = n(q * vec2(.34, .6) + w * .5 + 3.1) - .5;
  vec2 s = q * mix(vec2(.24, 1.25), vec2(.42, .92), uStorm) + w + fold * vec2(.16, .42) * (.35 + 1.5 * uStorm);
  float m = n(s) * .62 + n(s * 2.3 + w * .7 + .37) * .26 + n(s * 5.1 + w * 1.3) * .12;
  float band = smoothstep(1.02, .1, t);
  float calm = smoothstep(.5, .78, m) * band * (1. - uStorm);
  c = mix(c, mix(uLow, vec3(1.), .45), calm * .5 * free * (1. - uNight * .93));
  float dark = smoothstep(.33, .74, m);
  float lit = smoothstep(.5, .66, m) - smoothstep(.64, .84, m);
  c = mix(c, uCloud, dark * uStorm * .92 * smoothstep(1.12, .25, t) * free);
  c += uSunCol * lit * uStorm * .11 * free * smoothstep(0., .8, t);
  // Rain, on a slant, only while price is running.
  vec2 r = vec2(p.x + p.y * .22, p.y);
  float k = floor(r.x / 5.);
  float fall = fract(r.y / (190. + 160. * h(vec2(k, 4.))) - uTime * (1.7 + h(vec2(k, 9.))) + h(vec2(k, 1.)));
  float streak = smoothstep(.86, 1., fall) * smoothstep(.6, .0, abs(fract(r.x / 5.) - .5) * 2.) * step(.52, h(vec2(k, 2.)));
  c += streak * uStorm * uStorm * .15 * free;
  // Printed grain, plus enough noise to stop the gradient from banding.
  float g = h(floor(gl_FragCoord.xy / max(1., uDpr * .75)) + .5) - .5;
  c *= 1. + g * .045;
  o = vec4(c, 1.);
}`;

const rangeFrag = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uRes; uniform float uDpr, uWind, uHaze, uShade;
uniform vec4 uLayer[6];
uniform vec4 uView[6];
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
  for (int k = 0; k < 6; k++) {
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
    vec2 at = p / uRes;
    col *= 1. - uShade * .42 * smoothstep(.5, .74, at.y) * smoothstep(1.05, .35, at.x);
    float a = inside * L.w;
    acc = vec4(col * a, a) + acc * (1. - a);
  }
  float g = h1(dot(floor(gl_FragCoord.xy), vec2(.0137, .7311))) - .5;
  acc.rgb *= 1. + g * .04;
  o = acc;
}`;

const seedVert = `#version 300 es
in vec2 a;
in vec4 i0; in vec4 i1; in vec4 i2; in vec4 i3;
uniform vec2 uRes, uShift; uniform float uDpr;
out vec2 v; flat out vec4 col, edge; flat out vec4 shape;
void main(){
  // i0 = x, y, half length, half width. i1 = angle, kind, alpha, sheen.
  vec2 pad = i0.zw + 1.5 / uDpr;
  vec2 q = a * pad; v = q / max(i0.zw, vec2(.01));
  float c = cos(i1.x), s = sin(i1.x);
  vec2 p = i0.xy + uShift + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
  col = i2; edge = i3; shape = vec4(i1.y, i1.z, i1.w, i0.w * uDpr);
}`;

const seedFrag = `#version 300 es
precision highp float;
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
  } else {
    float d = length(v);
    a = smoothstep(1., 1. - 2. * aa, d);
    c = mix(col.rgb, edge.rgb, smoothstep(.2, 1., d));
  }
  a *= shape.y;
  o = vec4(c * a, a);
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

  // Texture 0: tiling noise. Texture 1: heights, one row for each range, with
  // the third row rewritten as the drawn mountain gains detail.
  const noise = fbmTile(256);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const rows = 6,
    data = new Float32Array(COLUMNS * rows);
  ranges.forEach((r, k) => data.set(r, (k < DRAWN ? k : k + 1) * COLUMNS));
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, COLUMNS, rows, 0, gl.RED, gl.FLOAT, data);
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
    // Replace the drawn mountain's outline.
    outline(heights) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, DRAWN, COLUMNS, 1, gl.RED, gl.FLOAT, heights);
    },
    draw({ sky: S, hills: R, seeds: buf, behind, count, shift }) {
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
      const group = (first, n) => {
        if (n < 1) return;
        gl.useProgram(seeds.p);
        gl.bindVertexArray(seedVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
        pointers(first);
        set(seeds.at, "uRes", [W, H]);
        set(seeds.at, "uShift", shift);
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
      group(behind, count - behind);
    },
    lost: () => gl.isContextLost(),
  };
}
