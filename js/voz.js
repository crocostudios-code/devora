// Ouvir o livro: lê frase por frase, destaca a frase e vira a página sozinho.
import { prefs } from './db.js';

// Separa um texto em frases: [frase, onde começa].
export function emFrases(t, idioma = 'pt') {
  const seg = window.Intl?.Segmenter && new Intl.Segmenter(idioma.split(/[-_]/)[0] || 'pt', { granularity: 'sentence' });
  const partes = seg ? [...seg.segment(t)].map(s => [s.segment, s.index]) : [...t.matchAll(/[^.!?…]+[.!?…]*\s*/g)].map(m => [m[0], m.index]);
  // "O Dr. Matos" é uma frase só: abreviação não termina nada.
  for (let k = 0; k < partes.length - 1;) if (/(?:^|[\s—(“"])(?:dr|dra|sr|sra|srs|exm[ao]|ilm[ao]|prof|pe|cap|cel|gen|v|s|d|n|pág|[A-Z])\.\s*$/i.test(partes[k][0]) && partes[k + 1]) partes.splice(k, 2, [partes[k][0] + partes[k + 1][0], partes[k][1]]); else k++;
  return partes;
}
export class Voz {
  constructor(leitor, ao) { this.l = leitor; this.ao = ao; this.falando = false; this.vez = 0; }
  static existe() { return 'speechSynthesis' in window; }
  frases() {
    const saida = [], blocos = [];
    for (const { n, ini } of this.l.nos) {
      const b = n.parentElement.closest('p,h1,h2,h3,h4,h5,h6,li,blockquote,td,dd,dt,figcaption,div');
      const u = blocos.at(-1);
      if (u && u.b === b) u.t += n.data; else blocos.push({ b, t: n.data, ini });
    }
    for (const { t, ini } of blocos) {
      const partes = emFrases(t, this.l.doc.idioma);
      for (const [s, i] of partes) if (/[\p{L}\d]/u.test(s)) saida.push({ s: s.trim(), a: ini + i, b: ini + i + s.trimEnd().length });
    }
    return saida;
  }
  voz() {
    const id = this.l.doc.idioma.replace('_', '-').toLowerCase(), vs = speechSynthesis.getVoices();
    const lingua = v => v.lang.replace('_', '-').toLowerCase();
    const iguais = vs.filter(v => lingua(v).split('-')[0] === id.split('-')[0]);
    const exatas = iguais.filter(v => lingua(v) === (id === 'pt' ? 'pt-br' : id));
    const lista = exatas.length ? exatas : iguais;
    return lista.find(v => /natural|premium|enhanced|google|siri/i.test(v.name)) || lista.find(v => v.default) || lista[0];
  }
  comecar() { this.falando = true; this.fr = this.frases(); this.i = Math.max(0, this.fr.findIndex(f => f.b > this.l.car)); this.falar(); this.ao(true); }
  async falar() {
    const vez = ++this.vez; speechSynthesis.cancel();
    if (!this.falando) return;
    while (this.i >= this.fr.length) {
      if (this.l.cap >= this.l.doc.pesos.length - 1) return this.parar();
      if (!await this.l.carregar(this.l.cap + 1) || vez !== this.vez) return;
      this.l.mostrar(0, false); this.fr = this.frases(); this.i = 0;
    }
    const f = this.fr[this.i], u = new SpeechSynthesisUtterance(f.s), v = this.voz();
    if (v) u.voice = v;
    u.lang = v?.lang || this.l.doc.idioma; u.rate = prefs.voz;
    const p = this.l.paginaDoCar(f.a); if (p !== this.l.pag) this.l.mostrar(p);
    this.destacar(f);
    u.onend = () => { if (vez === this.vez) { this.i++; this.falar(); } };
    u.onerror = e => { if (vez === this.vez && !/interrupted|canceled/.test(e.error)) this.parar('Este aparelho não conseguiu ler em voz alta. Confira se há uma voz em português instalada.'); };
    this.atual = u; speechSynthesis.speak(u);
  }
  destacar(f) {
    if (!window.Highlight || !CSS.highlights) return;
    const a = this.l.local(f.a), b = this.l.local(f.b - 1), r = document.createRange();
    r.setStart(a.no, a.i); r.setEnd(b.no, b.i + 1); CSS.highlights.set('voz', new Highlight(r));
  }
  pular(d) { if (!this.falando) return; this.i = Math.max(0, this.i + d); this.falar(); }
  daqui() { if (this.falando) { this.fr = this.frases(); this.i = Math.max(0, this.fr.findIndex(f => f.a >= this.l.car)); this.falar(); } }
  parar(erro) { if (!this.falando) return; this.falando = false; this.vez++; speechSynthesis.cancel(); CSS.highlights?.delete('voz'); this.ao(false, erro); }
}
