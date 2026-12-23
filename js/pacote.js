// Uma HQ feita de várias imagens vai num pacote só: DVP1, o tamanho do índice, o índice e as imagens.
export function embrulhar(ps) { const i = new TextEncoder().encode(JSON.stringify(ps.map(p => [p.size, p.type]))); return new Blob(['DVP1', new Uint32Array([i.length]), i, ...ps]); }
export async function desembrulhar(b) {
  if (await b.slice(0, 4).text() !== 'DVP1') return null; const t = new Uint32Array(await b.slice(4, 8).arrayBuffer())[0]; let p = 8 + t;
  return JSON.parse(await b.slice(8, p).text()).map(([n, tipo]) => b.slice(p, p += n, tipo));
}
