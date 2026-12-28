/** Sorteio com semente fixa: o cenário sai igual em toda partida. */
export function sorteador(semente: number): () => number {
  return () => {
    semente = (semente * 16807) % 2147483647;
    return semente / 2147483647;
  };
}

const grao = (x: number, y: number, z: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Ruído suave de 0 a 1. */
export function ruido(x: number, y: number, z = 0): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [fx, fy, fz] = [s(x - ix), s(y - iy), s(z - iz)];
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  const face = (k: number) =>
    m(m(grao(ix, iy, k), grao(ix + 1, iy, k), fx), m(grao(ix, iy + 1, k), grao(ix + 1, iy + 1, k), fx), fy);
  return m(face(iz), face(iz + 1), fz);
}

/** O mesmo ruído, para os materiais. */
export const RUIDO_GLSL = `
  float grao(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float ruido(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(grao(i), grao(i + vec3(1,0,0)), f.x), mix(grao(i + vec3(0,1,0)), grao(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(grao(i + vec3(0,0,1)), grao(i + vec3(1,0,1)), f.x), mix(grao(i + vec3(0,1,1)), grao(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }`;
