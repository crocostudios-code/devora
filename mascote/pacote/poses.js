// As poses do pacote. Só mexem no esqueleto, pelos mesmos controles do vida.js: forma, cores e materiais são os aprovados.
// ang = giro do corpo (negativo mostra o lado esquerdo da tela); c = controles; cauda = [curva, altura] por osso; senta = 0..1
const BR = { eX: .67, dX: .67, eY: .85, dY: .85 }; // braços um tico mais abertos: o polegar não encosta na barriga
export const POSES = {
  'angulo-frente': { ang: 0, c: BR }, 'angulo-3-4': { ang: -32, c: BR }, 'angulo-lado': { ang: -90, c: BR }, 'angulo-costas': { ang: 180, c: BR },
  'pose-curioso-olhando-para-baixo': { ang: 32, exp: 'curioso', c: { tx: .24, rx: .05, tz: .05, cx: .14, cy: .02, cz: .10, gx: -.04, gy: -.10, pE: -.66, pD: -.58, pz: .24, inf: .30, pup: 1.30, jaw: .10, eX: .62, eY: .96, eZ: .54, dX: .78, dY: .84, dZ: -.02, mE: .2, lE: -.20, lD: .16, fE: .10 }, cauda: [.42, .16] },
  'pose-abracando-algo-grande': { ang: 34, exp: 'feliz', c: { tx: -.04, tz: -.05, rz: .02, cx: -.02, cz: -.17, cy: -.05, pE: 1, pD: 1, inf: .9, jaw: .07, eX: .50, eY: 1.20, eZ: .60, dX: .52, dY: 1.02, dZ: .60, mE: -.25, mD: -.25, lE: -.12, lD: .12 }, cauda: [-.40, .22] },
  'pose-sentado-satisfeito': { ang: -26, exp: 'orgulhoso', senta: 1, c: { tx: -.08, tz: .05, cx: .03, cz: .13, cy: .10, gx: 0, gy: 0, pE: .18, pD: .14, pz: 0, inf: .75, jaw: .06, pup: 1.16, eX: .44, eY: .84, eZ: .63, dX: .84, dY: .72, dZ: .02, mE: -.3 }, cauda: [.55, .02] },
  'pose-costas-olhando-para-cima': { ang: 150, exp: 'curioso', c: { tx: -.12, tz: .04, cx: -.34, cy: -.80, cz: .06, gx: -.30, gy: .24, pE: -.45, pD: -.45, pup: 1.18, jaw: .14, eX: .78, eY: .88, eZ: .10, dX: .74, dY: .82, dZ: -.02, lE: .05, lD: -.12, sq: 1.02 }, cauda: [.45, .14] },
  'pose-acenando': { ang: -16, exp: 'feliz', c: { tx: -.05, tz: .09, rz: -.03, cx: -.08, cy: .06, cz: -.14, jaw: .32, inf: .58, pE: -.1, pD: -.1, pup: 1.14, gx: .04, gy: .02, eX: .97, eY: 1.60, eZ: .24, mE: .22, dX: .80, dY: .82, dZ: .14, lD: -.10, lE: .06 }, cauda: [.35, .16] },
};
