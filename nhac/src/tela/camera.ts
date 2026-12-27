import * as THREE from 'three';
import { CONFIG } from '../config';

const { arena, tela } = CONFIG;

/** Os cantos do que precisa aparecer: a arena inteira, com altura para a cabeça dos Crocs. */
const CANTOS = [-1, 1].flatMap((lx) =>
  [-1, 1].flatMap((lz) =>
    [0, 1].map((y) => new THREE.Vector3((lx * arena.largura) / 2, y, (lz * arena.comprimento) / 2)),
  ),
);

export function criarCamera(): THREE.PerspectiveCamera {
  const c = tela.camera;
  const camera = new THREE.PerspectiveCamera(c.campoDeVisaoGraus, 1, 1, 100);
  const inclinacao = THREE.MathUtils.degToRad(c.inclinacaoGraus);
  camera.position.set(0, Math.sin(inclinacao) * c.distancia, Math.cos(inclinacao) * c.distancia);
  camera.lookAt(0, 0, 0);
  return camera;
}

/** Encaixa a arena no espaço livre entre a faixa de cima e a de baixo, em pixels. */
export function enquadrar(camera: THREE.PerspectiveCamera, largura: number, altura: number, topo: number, base: number) {
  camera.aspect = largura / altura;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const caixa = new THREE.Box2();
  for (const canto of CANTOS) {
    const p = canto.clone().project(camera);
    caixa.expandByPoint(new THREE.Vector2(p.x, p.y));
  }
  const tamanho = caixa.getSize(new THREE.Vector2());
  const centro = caixa.getCenter(new THREE.Vector2());
  const alturaLivre = (2 * Math.max(1, altura - topo - base)) / altura;
  const escala = Math.min(2 / tamanho.x, alturaLivre / tamanho.y);
  const meioLivre = (base - topo) / altura;
  const ajuste = new THREE.Matrix4()
    .makeTranslation(-centro.x * escala, meioLivre - centro.y * escala, 0)
    .multiply(new THREE.Matrix4().makeScale(escala, escala, 1));
  camera.projectionMatrix.premultiply(ajuste);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
