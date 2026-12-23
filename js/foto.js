// A foto da Conta Crocô Studios: uma só para todos os apps.
import { api, contaAtual, SERVIDOR, enviarArquivo } from './conta.js';
const PASTA = () => SERVIDOR.url.replace(/\/$/, '') + '/storage/v1/object/public/media/';
// Só aceita foto guardada no nosso servidor ou embutida: nunca carrega imagem de fora.
export const fotoBoa = f => typeof f === 'string' && (/^data:image\/(webp|jpeg|png);base64,/.test(f) || (!!SERVIDOR.url && f.startsWith(PASTA()))) ? f : '';
// Corta no quadrado do meio e deixa leve.
async function encolher(arq, lado, q) {
  let b; try { b = await createImageBitmap(arq); } catch { throw new Error('Não consegui abrir essa imagem. Tente uma foto JPG ou PNG.'); }
  const c = document.createElement('canvas'), m = Math.min(b.width, b.height); c.width = c.height = Math.min(lado, m); const x = c.getContext('2d'); x.fillStyle = '#0E1213'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, (b.width - m) / 2, (b.height - m) / 2, m, m, 0, 0, c.width, c.height); b.close?.();
  const faz = t => new Promise(ok => c.toBlob(ok, t, q)); let s = await faz('image/webp'); if (s?.type !== 'image/webp') s = await faz('image/jpeg'); // o Safari não grava WebP
  if (!s) throw new Error('Não consegui preparar essa imagem.'); return s;
}
const embutida = b => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(b); });
// Quem tem perfil no Crocord troca a foto de lá, que é a mesma daqui. Quem não tem guarda no Devora até ter.
export async function trocarFoto(arq) {
  const eu = contaAtual().id, [la] = await api('profiles?select=id&id=eq.' + eu);
  if (la) {
    const b = await encolher(arq, 512, .86), nome = `${eu}/avatar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${b.type.slice(6).replace('jpeg', 'jpg')}`;
    await enviarArquivo('media/' + nome, b); const url = PASTA() + nome;
    const r = await api('profiles?id=eq.' + eu, { metodo: 'PATCH', corpo: { avatar_url: url }, mais: { prefer: 'return=representation' } }); if (!r?.length) throw new Error('A foto não foi aceita agora. Tente de novo.'); return url;
  }
  let d; for (const [lado, q] of [[256, .82], [192, .7], [128, .6]]) { d = await embutida(await encolher(arq, lado, q)); if (d.length <= 90000) break; }
  await api('devora_perfis?id=eq.' + eu, { metodo: 'PATCH', corpo: { foto: d } }); return d;
}
// Foto escolhida aqui antes de a pessoa abrir o Crocord: vai para lá assim que existir um perfil sem foto.
export async function levarFoto(minha) {
  if (!minha?.startsWith('data:')) return minha; const [la] = await api('profiles?select=avatar_url&id=eq.' + contaAtual().id); if (!la || la.avatar_url) return minha;
  const [cab, dados] = minha.split(','), b = new Blob([Uint8Array.from(atob(dados), l => l.charCodeAt(0))], { type: cab.slice(5).split(';')[0] }); return trocarFoto(b);
}
