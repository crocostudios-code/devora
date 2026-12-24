// Um quadro parado de cada cena (etapa 1 da propaganda). Medidas do palco em unidades do Croc (ele tem 2.46 de altura).
const TINTA3 = [[900, 1010, 560], [235, 800, 420], [800, 1420, 330]], TUDO = [[540, 960, 2400]];
let lemb;
export async function lembranca(P) { // a lembrança: Croc aprovado (renderizado agora) entre a Lila e o Tuca pintados
  if (lemb) return lemb; const { THREE, r } = P, im = s => new Promise(k => { const i = new Image(); i.onload = () => k(i); i.src = s; }), [f, a] = await Promise.all([im('lembranca-fundo.png'), im('lembranca-amigos.png')]);
  P.limpa(); P.croc({ exp: 'feliz', c: { cz: .05, eX: .95, eY: 1.12, eZ: .25, dX: .95, dY: 1.12, dZ: .25 } }); const c = document.createElement('canvas'); c.width = c.height = 900; const x = c.getContext('2d'); x.drawImage(f, 0, 0, 900, 900); x.drawImage(P.soCroc(900, 2.75, 1.42), 0, 0); x.drawImage(a, 0, 0, 900, 900);
  lemb = new THREE.CanvasTexture(c); lemb.colorSpace = THREE.NoColorSpace; return lemb;
}
const lado = (P, L, dx, dy, dz) => { const m = P.mao(L); return [m.x + dx, m.y + dy, m.z + dz]; };
export const CENAS = {
  // 1: quase só papel. Ele cutuca o vidro e a peça acende
  1(P) { P.limpa(); P.croc({ x: -.50, ang: 58, exp: 'curioso', c: { pE: -.62, pD: -.58, pup: 1.25, pz: .10, cx: -.10, cz: .15, cy: -.06, gx: -.10, gy: -.12, tx: .24, rx: .10, z: 0, jaw: .20, dX: -.02, dY: .66, dZ: 1.3, eX: .66, eY: 1.05, eZ: -.10, cau: -.3, caup: .22, lD: -.12 } });
    P.poe('ladrilho', { p: lado(P, 'D', .50, -.17, .04), r: [-.08, -.38, -.12], e: .82, luz: .9 }); P.quadro({ forca: { ladrilho: 1.2 } }); },
  // 2: tudo cai, ele tenta segurar tudo e já está indo embora
  2(P) { P.limpa(); P.croc({ x: .05, ang: -14, exp: 'assustado', c: { rz: .34, y: .03, rx: -.06, cz: -.26, cx: -.14, jaw: .32, lE: -.80, fE: .3, lD: .12, eX: .98, eY: 1.25, eZ: .42, dX: .36, dY: .86, dZ: .62, cau: .5, caup: .35, gx: -.18, gy: .16 } });
    P.poe('gibi', { p: [-.36, 1.02, .85], r: [.05, -.2, .42], e: .74 }); P.poe('balao', { p: lado(P, 'E', .30, .12, .18), r: [0, -.25, -.35], e: .82 }); P.poe('insignia', { p: [-.42, 2.95, .1], r: [.2, .3, .3], e: .66, sombra: false }); P.poe('ligar', { p: [-1.20, 2.02, .1], r: [.1, .5, -.3], e: .70 }); P.poe('controle', { p: [.93, .37, .75], r: [-.12, -.42, .42], e: .74 }); P.poe('ladrilho', { p: [-1.30, .42, .15], r: [-.1, .4, .12], e: .74, luz: .5 }); P.quadro({}); },
  // 3: encaixa o gibi na estante do jeito dele, torto, e a tinta se espalha
  3(P) { P.limpa(); P.croc({ x: -.30, z: -.45, ang: 47, exp: 'feliz', c: { cx: -.10, cz: .16, cy: .12, pE: -.18, pD: -.18, pup: 1.2, inf: .35, jaw: .22, gx: .16, gy: .06, tx: .10, tz: -.06, eX: .80, eY: 1.42, eZ: .75, dX: .10, dY: 1.12, dZ: 1.2, lD: -.18, cau: .2, caup: .2 } });
    P.poe('gibi', { p: P.em(792, 842, -.9), r: [0, -.28, -.17], e: .76, luz: .8, sombra: false }); P.poe('balao', { p: P.em(238, 694, -1.7), r: [0, .2, .09], e: .66, luz: .5, sombra: false }); P.poe('controle', { p: [.96, .37, .72], r: [-.12, -.3, .18], e: .70, luz: .5 }); P.poe('insignia', { p: [-1.18, .36, .75], r: [-.2, .4, .3], e: .62 }); P.poe('ligar', { p: [-.68, .33, 1.35], r: [-.25, .1, -.3], e: .62 }); P.quadro({ tinta: TINTA3 }); },
  // 4: sentado, abraçado na última peça
  async 4(P) { const L = await lembranca(P); P.limpa(); P.croc({ x: 0, z: .1, ang: -8, exp: 'feliz', c: { inf: .60, jaw: .12, pE: -.02, pD: -.02, pz: -.04, pup: 1.25, cx: -.10, cz: .13, cy: .04, gx: 0, gy: -.16, tx: .02, eX: .66, eY: .74, eZ: .74, dX: .66, dY: .74, dZ: .74, mE: -.3, mD: -.3, cau: .5, caup: .25 }, extra: P.senta, desce: .055 });
    const a = P.mao('E'), b = P.mao('D'), q = P.poe('ladrilho', { p: [(a.x + b.x) / 2, (a.y + b.y) / 2 - .08, (a.z + b.z) / 2 + .02], r: [-.14, -.12, -.06], e: .86, luz: 1, halo: .35 }); q.g.userData.u.temL.value = 1; q.g.userData.u.lemb.value = L;
    P.poe('gibi', { p: P.em(792, 852, -1.2), r: [0, -.28, -.17], e: .70, luz: .35, sombra: false }); P.poe('balao', { p: P.em(238, 694, -1.7), r: [0, .2, .09], e: .66, luz: .35, sombra: false }); P.poe('insignia', { p: P.em(634, 682, -1.7), r: [0, -.1, -.16], e: .48, luz: .35, sombra: false }); P.poe('ligar', { p: P.em(212, 1030, -1.2), r: [-.05, .3, .12], e: .50, luz: .4, sombra: false }); P.poe('controle', { p: [.98, .34, .62], r: [-.12, -.4, .18], e: .64, luz: .35 });
    P.quadro({ tinta: TUDO, noite: .8, z: 1.12, cy: 1000, forca: { ladrilho: 1.25 }, raio: { ladrilho: 640 }, corLuz: { ladrilho: [1.0, .80, .46] } }); },
};
