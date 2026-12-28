import * as THREE from 'three';
import { CONFIG } from '../config';

const { mapa, camera: C } = CONFIG.tela;
const PERTO = 20;
const LONGE = 120;

/** Onde a imagem de referência ficaria na tela, em pixels da página. É ela que dá o enquadramento. */
export interface Encaixe {
  escala: number;
  x: number;
  y: number;
}

export function criarCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, C.altura, C.z);
  camera.rotation.x = -C.inclinacao;
  camera.updateMatrixWorld();
  return camera;
}

/**
 * Encaixa o mapa pela largura. Se a tela for baixa demais para mostrar os dois Crocs
 * acima dos botões, diminui o mapa inteiro em vez de cortar.
 */
export function encaixar(largura: number, altura: number, base: number): Encaixe {
  const livre = Math.max(1, altura - base);
  const escala = Math.min(largura / mapa.largura, livre / (mapa.baseDaBriga - mapa.topoDaBriga));
  return {
    escala,
    x: (largura - mapa.largura * escala) / 2,
    y: Math.min(mapa.folgaNoTopo, livre - mapa.baseDaBriga * escala),
  };
}

/** Faz a câmera 3D ver o chão na mesma perspectiva da imagem de referência. */
export function alinhar(camera: THREE.PerspectiveCamera, e: Encaixe, largura: number, altura: number) {
  const foco = 2 * C.foco * e.escala;
  const centroX = (2 * (e.x + C.centro[0] * e.escala)) / largura - 1;
  const centroY = 1 - (2 * (e.y + C.centro[1] * e.escala)) / altura;
  camera.projectionMatrix.set(
    foco / largura, 0, -centroX, 0,
    0, foco / altura, -centroY, 0,
    0, 0, -(LONGE + PERTO) / (LONGE - PERTO), (-2 * LONGE * PERTO) / (LONGE - PERTO),
    0, 0, -1, 0,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
