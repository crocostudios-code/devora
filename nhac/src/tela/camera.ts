import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Ponto } from '../logica/terreno';

const { mapa, camera: C } = CONFIG.tela;
const PERTO = 20;
const LONGE = 120;

/** Onde a imagem do mapa fica na tela, em pixels da página. */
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
 * Encaixa a imagem pela largura. Se a tela for baixa demais para mostrar os dois Crocs
 * acima dos botões, diminui a imagem inteira em vez de cortar.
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

/** Faz a câmera 3D ver o chão exatamente onde ele está desenhado na imagem. */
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

/** Ponto do chão que aparece em um pixel da imagem. */
export function chaoNoPixel(u: number, v: number): Ponto {
  const lado = (u - C.centro[0]) / C.foco;
  const cima = -(v - C.centro[1]) / C.foco;
  const [cos, sen] = [Math.cos(C.inclinacao), Math.sin(C.inclinacao)];
  const t = C.altura / (sen - cima * cos);
  return { x: lado * t, z: C.z - (cos + cima * sen) * t };
}
