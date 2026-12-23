// Conta Crocô Studios: e-mail e senha, no mesmo projeto Supabase do Crocord. Quem já é de lá entra com o vulgo também.
import { SERVIDOR } from './servidor.js';
export { SERVIDOR };
const GUARDA = 'croco-conta';
let sessao = null; try { sessao = JSON.parse(localStorage.getItem(GUARDA) || 'null'); } catch {}
export const contaAberta = () => !!(SERVIDOR.previa || SERVIDOR.url && SERVIDOR.chave);
export const contaAtual = () => sessao && { email: sessao.email, id: sessao.id };
export const emailValido = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const guarda = s => { sessao = s; try { s ? localStorage.setItem(GUARDA, JSON.stringify(s)) : localStorage.removeItem(GUARDA); } catch {} };
const daResposta = (r, email) => ({ email: r.user?.email || email, id: r.user?.id, ficha: r.access_token, renova: r.refresh_token, vence: Date.now() + (r.expires_in || 3600) * 1000 });

// O link do e-mail (confirmar conta, senha nova) volta para o app com a entrada escrita depois do #.
const volta = () => '?redirect_to=' + encodeURIComponent(location.origin + location.pathname);
export let chegada = ''; // 'senha' = veio trocar a senha; 'conta' = acabou de confirmar; 'venceu' = link velho
if (SERVIDOR.url && /[#&](access_token|error_code)=/.test(location.hash)) {
  const h = new URLSearchParams(location.hash.slice(1)); history.replaceState(null, '', location.pathname + location.search);
  try { if (h.get('error_code')) chegada = 'venceu'; else { const eu = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(h.get('access_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), l => l.charCodeAt(0))));
    guarda({ email: eu.email, id: eu.sub, ficha: h.get('access_token'), renova: h.get('refresh_token'), vence: Date.now() + (+h.get('expires_in') || 3600) * 1000 }); chegada = h.get('type') === 'recovery' ? 'senha' : 'conta'; } } catch { chegada = 'venceu'; }
}

async function chamar(caminho, { metodo = 'POST', corpo, ficha, mais } = {}) {
  if (SERVIDOR.previa) throw new Error('Nesta prévia ainda não dá para entrar.');
  try { return await fetch(SERVIDOR.url.replace(/\/$/, '') + caminho, { method: metodo, headers: { apikey: SERVIDOR.chave, ...(corpo !== undefined && { 'content-type': 'application/json' }), ...(ficha && { authorization: 'Bearer ' + ficha }), ...mais }, body: corpo === undefined ? undefined : JSON.stringify(corpo) }); }
  catch { throw new Error('Não consegui falar com o servidor. Confira a internet.'); }
}
async function pedir(caminho, corpo, ficha, metodo) {
  const r = await chamar('/auth/v1/' + caminho, { corpo, ficha, metodo });
  if (r.status === 429) throw new Error('Muitas tentativas seguidas. Espere um pouco e tente de novo.');
  const j = r.status === 204 ? {} : await r.json().catch(() => ({})), erro = j.error_code || j.code || '';
  if (r.ok) return j;
  const frase = { invalid_credentials: 'E-mail ou senha não bateram.', email_not_confirmed: 'Falta confirmar: abra o e-mail que a gente mandou e toque no link. Depois entre aqui.', user_banned: 'Essa conta está bloqueada.', same_password: 'Essa já era a sua senha. Escolha outra.', weak_password: 'Essa senha é fraca. Tente uma maior, com letras e números.', user_already_exists: 'Esse e-mail já tem uma conta Crocô Studios.', email_exists: 'Esse e-mail já tem uma conta Crocô Studios.', signup_disabled: 'A criação de contas está fechada agora.', email_address_invalid: 'Esse e-mail não foi aceito. Confira se está certo.', over_email_send_rate_limit: 'Muitos e-mails agora há pouco. Espere um tempinho e tente de novo.' }[erro] || (r.status === 400 && /password/.test(caminho) ? 'E-mail ou senha não bateram.' : 'O servidor não respondeu direito. Tente de novo.'); throw Object.assign(new Error(frase), { tem: /exists/.test(erro) });
}
// Quem usa vulgo no Crocord tem um e-mail interno feito a partir dele (mesma conta do vulgo_slug de lá).
const tira = 'áàâãäåāçćčéèêëēěíìîïīñńóòôõöōúùûüūýÿž', poe = 'aaaaaaaccceeeeeeiiiiinnoooooouuuuuyyz';
const doVulgo = v => [...v.toLowerCase()].map(l => { const i = tira.indexOf(l); return i < 0 ? l : poe[i]; }).join('').replace(/[^a-z0-9]/g, '') + '@example.com';
export async function entrar(quem, senha) {
  const v = quem.trim(), email = v.includes('@') ? v.toLowerCase() : doVulgo(v), r = await pedir('token?grant_type=password', { email, password: senha });
  if (!r.access_token) throw new Error('O servidor não respondeu direito. Tente de novo.'); guarda(daResposta(r, email));
}
// Devolve true se já entrou; false se falta tocar no link que foi para o e-mail.
export async function criar(email, senha) {
  if (SERVIDOR.previa) return false;
  const r = await pedir('signup' + volta(), { email, password: senha });
  if (r.access_token) { guarda(daResposta(r, email)); return true; }
  // Por segurança, o servidor não diz que o e-mail já tem conta; só manda a lista de entradas vazia.
  const u = r.user || r; if (Array.isArray(u.identities) && !u.identities.length) throw Object.assign(new Error('Esse e-mail já tem uma conta Crocô Studios.'), { tem: true });
  return false;
}
// Manda o link de senha nova. O servidor não conta se o e-mail existe, e o app também não.
export async function esqueci(email) { if (SERVIDOR.previa) return; await pedir('recover' + volta(), { email }); }
export async function novaSenha(senha) { await pedir('user', { password: senha }, await ficha(), 'PUT'); }
// Arquivos dos livros: POST guarda um Blob, GET traz, DELETE recebe a lista.
export async function chamarArquivo(method, onde, corpo) {
  const json = corpo && !(corpo instanceof Blob);
  try { return await fetch(SERVIDOR.url.replace(/\/$/, '') + '/storage/v1/object/' + onde, { method, headers: { apikey: SERVIDOR.chave, authorization: 'Bearer ' + await ficha(), ...(corpo && { 'content-type': json ? 'application/json' : 'application/octet-stream' }) }, body: json ? JSON.stringify(corpo) : corpo }); }
  catch { throw new Error('Não consegui falar com o servidor. Confira a internet.'); }
}
// Guarda um arquivo no espaço de fotos do servidor.
export async function enviarArquivo(onde, blob) {
  let r; try { r = await fetch(SERVIDOR.url.replace(/\/$/, '') + '/storage/v1/object/' + onde, { method: 'POST', headers: { apikey: SERVIDOR.chave, authorization: 'Bearer ' + await ficha(), 'content-type': blob.type, 'cache-control': 'max-age=31536000' }, body: blob }); } catch { throw new Error('Não consegui falar com o servidor. Confira a internet.'); }
  if (!r.ok) throw new Error('A foto não foi aceita agora. Tente de novo.');
}
export async function sair() { const f = sessao?.ficha; guarda(null); if (f && contaAberta()) await pedir('logout', {}, f).catch(() => {}); }

// A entrada vale por uma hora e se renova sozinha. Um pedido de renovação por vez: o servidor só aceita cada um uma vez.
let renovando = null;
async function ficha() {
  if (!sessao) return null; if (sessao.vence - Date.now() > 60000) return sessao.ficha;
  renovando ||= (async () => { const s = sessao, r = await chamar('/auth/v1/token?grant_type=refresh_token', { corpo: { refresh_token: s.renova } });
    if ([400, 401, 403].includes(r.status)) { guarda(null); throw new Error('Sua entrada venceu. Entre de novo com o e-mail.'); }
    if (!r.ok) throw new Error('O servidor não respondeu agora.'); if (sessao) guarda(daResposta(await r.json(), s.email)); })().finally(() => { renovando = null; });
  await renovando; return sessao?.ficha;
}
// Conversa com as tabelas do servidor.
export async function api(caminho, { metodo = 'GET', corpo, mais } = {}) {
  const r = await chamar('/rest/v1/' + caminho, { metodo, corpo, mais, ficha: await ficha() });
  if (!r.ok) throw new Error('O servidor não aceitou agora. Tente de novo.');
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
