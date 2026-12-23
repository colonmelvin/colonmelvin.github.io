import { floor, random, smooth, mix } from "./math.js";
// Seven octaves of value noise that repeat at the edges.
export function fbmTile(size) {
  const field = new Float32Array(size * size);
  let lo = 1e9,
    hi = -1e9;
  for (let o = 0; o < 7; o++) {
    const n = 4 << o,
      amp = 0.54 ** o,
      r = random(711 + o),
      grid = Float32Array.from({ length: n * n }, () => r() - 0.5);
    for (let y = 0; y < size; y++) {
      const v = (y / size) * n,
        j = floor(v),
        fy = smooth(v - j),
        a = j * n,
        b = ((j + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * n,
          i = floor(u),
          k = (i + 1) % n,
          fx = smooth(u - i);
        field[y * size + x] += amp * mix(mix(grid[a + i], grid[a + k], fx), mix(grid[b + i], grid[b + k], fx), fy);
      }
    }
  }
  for (const v of field) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return Uint8Array.from(field, (v) => (255 * (v - lo)) / (hi - lo));
}
