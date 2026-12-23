// Cartão "Lendo agora": uma imagem para mandar aos amigos ou postar. É feita no aparelho, sem servidor.
// Tudo entra como blob para a imagem poder ser salva mesmo dentro de um quadro isolado.
const guardadas = new Map();
// Safari às vezes recusa decode() ou perde o arquivo guardado: por isso há mais de um caminho.
const carregar = src => new Promise((ok, nao) => { const i = new Image(); i.onload = () => i.naturalWidth ? ok(i) : nao(new Error('imagem vazia')); i.onerror = () => nao(new Error('imagem não abriu')); i.src = src; });
async function deBlob(b) {
  const u = URL.createObjectURL(b); try { return await carregar(u); } catch {} finally { setTimeout(() => URL.revokeObjectURL(u), 60000); }
  const bytes = new Uint8Array(await b.arrayBuffer()); let t = ''; for (let k = 0; k < bytes.length; k += 8192) t += String.fromCharCode(...bytes.subarray(k, k + 8192));
  return carregar(`data:${b.type || 'image/jpeg'};base64,${btoa(t)}`);
}
export async function figura(origem) {
  const chave = typeof origem === 'string' ? origem : null;
  if (chave && guardadas.has(chave)) return guardadas.get(chave);
  if (chave?.startsWith('data:')) return carregar(chave);
  let i; try { i = await deBlob(chave ? await (await fetch(chave)).blob() : origem); } catch (e) { if (!chave) throw e; i = await carregar(chave); }
  if (chave) guardadas.set(chave, i);
  return i;
}
// Quebra em até `max` linhas; o que sobra vira reticências.
export function quebrar(x, texto, larg, max) {
  const ls = ['']; const cabe = t => x.measureText(t).width <= larg;
  for (let p of texto.trim().split(/\s+/)) {
    if (cabe((ls.at(-1) + ' ' + p).trim())) { ls[ls.length - 1] = (ls.at(-1) + ' ' + p).trim(); continue; }
    if (ls.at(-1)) ls.push('');
    while (!cabe(p)) { let n = p.length; while (n > 1 && !cabe(p.slice(0, n))) n--; ls[ls.length - 1] = p.slice(0, n); ls.push(''); p = p.slice(n); }
    ls[ls.length - 1] = p;
  }
  if (ls.length <= max) return ls;
  let u = ls[max - 1]; while (u && !cabe(u + '…')) u = u.slice(0, -1);
  return [...ls.slice(0, max - 1), u.trimEnd() + '…'];
}
export async function fazerCartao({ titulo, autor, capa, nome, cor, frase, progresso, terminou, reserva }) {
  await Promise.all(['700 60px Sora', '400 30px Sora'].map(f => document.fonts.load(f, 'Aãç'))).catch(() => {});
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const caixa = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
  const grad = (a, b, w, h, [p, q]) => { const g = x.createLinearGradient(a, b, a + w, b + h); g.addColorStop(0, p); g.addColorStop(1, q); return g; };
  x.fillStyle = '#0E1213'; x.fillRect(0, 0, W, H);
  // Quem lê
  x.fillStyle = cor; caixa(70, 70, 120, 120, 60); x.fill(); x.fillStyle = '#0E1213';
  if (nome) { x.font = '700 56px Sora, sans-serif'; x.textAlign = 'center'; x.fillText([...nome][0].toUpperCase(), 130, 151); }
  else { x.beginPath(); x.arc(130, 116, 20, 0, 7); x.fill(); x.beginPath(); x.roundRect(94, 144, 72, 30, [30, 30, 8, 8]); x.fill(); }
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.fillStyle = '#F3EBDD'; x.font = '700 50px Sora, sans-serif'; x.fillText(quebrar(x, nome || 'Lendo agora', 800, 1)[0], 220, 122);
  x.fillStyle = '#A9B4B2'; x.font = '700 36px Sora, sans-serif'; x.fillText(terminou ? (nome ? 'terminou de ler' : 'Terminei de ler') : nome ? 'está lendo' : 'Uma história por vez', 220, 172);
  // Textos primeiro, para saber quanto sobra para a capa.
  x.font = '700 62px Sora, sans-serif'; const lt = quebrar(x, titulo, 940, 2);
  x.font = '400 38px Sora, sans-serif'; const lf = frase ? quebrar(x, `“${frase}”`, 900, 2) : [];
  const alto = lt.length * 68 + (autor ? 50 : 0) + (lf.length ? lf.length * 48 + 20 : 0) + (progresso != null ? 62 : 0);
  const topo = 240, base = 1235 - alto, lugar = base - topo - 60;
  const img = capa && await figura(capa).catch(() => null), prop = img ? img.naturalWidth / img.naturalHeight : 2 / 3;
  let h = lugar, w = h * prop; if (w > 860) { w = 860; h = w / prop; }
  const a = (W - w) / 2, b = topo + (lugar - h) / 2;
  x.save(); x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 60; x.shadowOffsetY = 26; x.fillStyle = reserva || '#1B2324'; caixa(a, b, w, h, 18); x.fill(); x.restore();
  x.save(); caixa(a, b, w, h, 18); x.clip();
  if (img) x.drawImage(img, a, b, w, h);
  else { x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 46px Sora, sans-serif'; quebrar(x, titulo, w - 60, 5).forEach((l, i) => x.fillText(l, W / 2, b + 110 + i * 54)); }
  x.restore();
  x.textAlign = 'center'; let y = base + 48;
  x.fillStyle = '#F3EBDD'; x.font = '700 62px Sora, sans-serif'; for (const l of lt) { x.fillText(l, W / 2, y); y += 68; }
  if (autor) { x.fillStyle = '#A9B4B2'; x.font = '400 34px Sora, sans-serif'; x.fillText(quebrar(x, autor, 900, 1)[0], W / 2, y - 14); y += 50; }
  if (lf.length) { x.fillStyle = '#F3EBDD'; x.font = '400 38px Sora, sans-serif'; y += 10; for (const l of lf) { x.fillText(l, W / 2, y - 10); y += 48; } y += 10; }
  if (progresso != null) {
    const t = Math.floor(progresso * 100) + '%'; x.fillStyle = '#ffffff24'; caixa(190, y - 18, 610, 14, 7); x.fill();
    if (progresso > 0) { x.fillStyle = grad(190, 0, 610, 0, ['#B6F23C', '#2EC4B6']); caixa(190, y - 18, Math.max(14, 610 * progresso), 14, 7); x.fill(); }
    x.fillStyle = '#F3EBDD'; x.textAlign = 'left'; x.font = '700 36px Sora, sans-serif'; x.fillText(t, 824, y + 2);
  }
  x.textAlign = 'left'; x.font = '700 30px Sora, sans-serif'; const marca = 'Devora', mw = x.measureText(marca).width + 58, mx = (W - mw) / 2;
  x.drawImage(await figura('icones/devora-p.svg'), mx, 1274, 44, 44); x.fillStyle = '#A9B4B2'; x.fillText(marca, mx + 58, 1306);
  return new Promise((ok, nao) => c.toBlob(q => q ? ok(q) : nao(new Error('imagem')), 'image/jpeg', 0.92));
}
