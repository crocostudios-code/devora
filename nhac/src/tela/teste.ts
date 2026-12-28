import * as THREE from 'three';
import { CONFIG } from '../config';

/** Modo de teste: as áreas invisíveis desenhadas por cima do mapa. */
export function criarModoDeTeste() {
  const grupo = new THREE.Group();
  grupo.visible = false;
  const tinta = (cor: number, opacity: number) =>
    new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity, depthTest: false, depthWrite: false });
  const por = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, z: number, ordem: number) => {
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), material);
    m.position.set(x, 0, z);
    m.renderOrder = ordem;
    grupo.add(m);
    return m;
  };
  const linha = (pontos: number[][], cor: number, fechada = false) => {
    const geo = new THREE.BufferGeometry().setFromPoints(pontos.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const l = new (fechada ? THREE.LineLoop : THREE.Line)(geo, new THREE.LineBasicMaterial({ color: cor, depthTest: false }));
    l.renderOrder = -5;
    grupo.add(l);
  };

  for (const i of CONFIG.arena.ilhotas) {
    por(new THREE.CircleGeometry(1, 64).scale(i.raioX, i.raioZ, 1), tinta(0x2b6bff, 0.42), i.x, i.z, -9);
    const volta = Array.from({ length: 64 }, (_, n) => (n / 64) * Math.PI * 2);
    linha(volta.map((a) => [i.x + Math.cos(a) * i.raioX, i.z + Math.sin(a) * i.raioZ]), 0xffffff, true);
  }
  for (const c of CONFIG.arena.caminhos) {
    // Uma forma só por caminho, para as emendas não somarem cor.
    const cor = tinta(c.lateral ? 0xff2bd0 : 0xffe600, 0.45);
    cor.stencilWrite = true;
    cor.stencilRef = c.lateral ? 1 : 2;
    cor.stencilFunc = THREE.NotEqualStencilFunc;
    cor.stencilZPass = THREE.ReplaceStencilOp;
    c.pontos.forEach(([x, z], n) => {
      por(new THREE.CircleGeometry(c.largura / 2, 24), cor, x, z, -8);
      if (!n) return;
      const [ax, az] = c.pontos[n - 1];
      const trecho = por(new THREE.PlaneGeometry(c.largura, Math.hypot(x - ax, z - az)), cor, (x + ax) / 2, (z + az) / 2, -8);
      trecho.rotation.y = Math.atan2(x - ax, z - az);
    });
    linha(c.pontos, 0x000000);
  }
  for (const p of Object.values(CONFIG.arena.posicaoCroc)) {
    por(new THREE.RingGeometry(CONFIG.croc.raio - 0.06, CONFIG.croc.raio, 40), tinta(0xffffff, 1), p.x, p.z, -4);
  }
  return grupo;
}
