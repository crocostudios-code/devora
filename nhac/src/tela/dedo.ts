import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Ponto } from '../logica/terreno';

/** Levanta o ponto acima do dedo ao arrastar, para a mão não cobrir o aliado. */
const FOLGA_DO_DEDO = 44;

interface Acoes {
  /** Tocou numa carta da mão. Devolve se dá para arrastar. */
  pegar(lugar: number): boolean;
  /** O aliado passaria por aqui. null é fora da arena. */
  passar(lugar: number, p: Ponto | null): void;
  /** Soltou na arena. */
  soltar(p: Ponto | null): void;
  /** Tocou na carta sem arrastar. */
  tocarCarta(lugar: number): void;
  /** Tocou na arena. */
  tocarArena(p: Ponto): void;
}

/** Liga o dedo ao jogo: arrastar a carta para a arena, ou tocar nela e depois no lugar. */
export function ligarDedo(canvas: HTMLCanvasElement, camera: THREE.Camera, botoes: HTMLElement[], acoes: Acoes) {
  const mira = new THREE.Raycaster();
  const chao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const { largura, comprimento } = CONFIG.arena;

  /** solto: passar das beiradas ainda vale, menos embaixo, onde ficam as cartas. */
  const naArena = (x: number, y: number, solto = false): Ponto | null => {
    const area = canvas.getBoundingClientRect();
    mira.setFromCamera(
      new THREE.Vector2(((x - area.left) / area.width) * 2 - 1, 1 - ((y - area.top) / area.height) * 2),
      camera,
    );
    const p = mira.ray.intersectPlane(chao, new THREE.Vector3());
    if (solto && p && p.z <= comprimento / 2 + 1) {
      return { x: Math.max(-largura / 2, Math.min(largura / 2, p.x)), z: Math.max(-comprimento / 2, p.z) };
    }
    const dentro = p && Math.abs(p.x) <= largura / 2 + 1 && Math.abs(p.z) <= comprimento / 2 + 1;
    return dentro ? { x: p.x, z: p.z } : null;
  };

  let arraste: { lugar: number; dedo: number; x: number; y: number; andou: boolean } | null = null;
  const pontoDoArraste = (e: PointerEvent) =>
    naArena(e.clientX, e.clientY - (e.pointerType === 'touch' ? FOLGA_DO_DEDO : 0), true);

  botoes.forEach((botao, lugar) => {
    botao.addEventListener('pointerdown', (e) => {
      if (arraste || !acoes.pegar(lugar)) return;
      arraste = { lugar, dedo: e.pointerId, x: e.clientX, y: e.clientY, andou: false };
    });
    // O teclado também dispara click; o do dedo já foi tratado ao soltar.
    botao.addEventListener('click', (e) => {
      if (e.detail === 0) acoes.tocarCarta(lugar);
    });
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== arraste?.dedo) return;
    if (Math.hypot(e.clientX - arraste.x, e.clientY - arraste.y) > 10) arraste.andou = true;
    if (arraste.andou) acoes.passar(arraste.lugar, pontoDoArraste(e));
  });
  addEventListener('pointerup', (e) => {
    if (e.pointerId !== arraste?.dedo) return;
    const { lugar, andou } = arraste;
    arraste = null;
    if (andou) acoes.soltar(pontoDoArraste(e));
    else acoes.tocarCarta(lugar);
  });
  addEventListener('pointercancel', (e) => {
    if (e.pointerId !== arraste?.dedo) return;
    arraste = null;
    acoes.soltar(null);
  });
  canvas.addEventListener('pointerup', (e) => {
    const p = arraste ? null : naArena(e.clientX, e.clientY);
    if (p) acoes.tocarArena(p);
  });
}

const TEMPO_PARA_SEGURAR = 320;

/**
 * Chama mostrar quando a pessoa segura o elemento parado, e esconder quando solta ou arrasta.
 * Devolve uma função que diz se o último toque foi segurado, para ele não contar como toque.
 */
export function ligarSegurar(alvo: HTMLElement, mostrar: () => void, esconder: () => void): () => boolean {
  let dedo: { id: number; x: number; y: number } | null = null;
  let relogio = 0;
  let segurou = false;
  const largar = () => {
    clearTimeout(relogio);
    if (dedo && segurou) esconder();
    dedo = null;
  };
  alvo.addEventListener('pointerdown', (e) => {
    if (dedo) return;
    dedo = { id: e.pointerId, x: e.clientX, y: e.clientY };
    segurou = false;
    relogio = window.setTimeout(() => {
      segurou = true;
      mostrar();
    }, TEMPO_PARA_SEGURAR);
  });
  addEventListener('pointermove', (e) => {
    if (dedo?.id === e.pointerId && Math.hypot(e.clientX - dedo.x, e.clientY - dedo.y) > 10) largar();
  });
  for (const fim of ['pointerup', 'pointercancel'] as const) {
    addEventListener(fim, (e) => {
      if (dedo?.id === e.pointerId) largar();
    });
  }
  // Clique depois de segurar não vale. O do teclado tem detail 0 e sempre vale.
  alvo.addEventListener(
    'click',
    (e) => {
      if (segurou && e.detail) e.stopImmediatePropagation();
    },
    true,
  );
  // No celular, segurar abriria o menu do navegador.
  alvo.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => segurou;
}
