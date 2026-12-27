import * as THREE from 'three';

type Vetor = [number, number, number];

/** Material fosco. É o único usado nos bonecos e no chão. */
export function tinta(cor: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.95, ...extra });
}

function peca(geo: THREE.BufferGeometry, mat: THREE.Material, pos: Vetor): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function esfera(mat: THREE.Material, raio: number, pos: Vetor, escala: Vetor = [1, 1, 1]) {
  const m = peca(new THREE.SphereGeometry(raio, 20, 14), mat, pos);
  m.scale.set(...escala);
  return m;
}

export function caixa(mat: THREE.Material, medidas: Vetor, pos: Vetor) {
  return peca(new THREE.BoxGeometry(...medidas), mat, pos);
}

export function capsula(mat: THREE.Material, raio: number, comprimento: number, pos: Vetor) {
  return peca(new THREE.CapsuleGeometry(raio, comprimento, 6, 16), mat, pos);
}

export function disco(mat: THREE.Material, raio: number, altura: number, pos: Vetor) {
  return peca(new THREE.CylinderGeometry(raio, raio, altura, 40), mat, pos);
}

export function argola(mat: THREE.Material, raio: number, grossura: number, pos: Vetor) {
  const m = peca(new THREE.TorusGeometry(raio, grossura, 10, 32), mat, pos);
  m.rotation.x = Math.PI / 2;
  return m;
}
