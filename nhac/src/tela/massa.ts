import * as THREE from 'three';

const cor = new THREE.Color();

/**
 * Junta muitas formas simples, cada face com a sua cor, em um objeto só.
 * O cenário inteiro vira um desenho por vez para o celular, em vez de centenas.
 */
export class Massa {
  private pontos: number[] = [];
  private cores: number[] = [];

  /** variar clareia ou escurece cada face, no sorteio, para não ficar chapado. */
  constructor(
    private sorte: () => number,
    private variar = 0.06,
  ) {}

  private pintar(tom: THREE.ColorRepresentation, variar = this.variar) {
    cor.set(tom);
    const luz = 1 + (this.sorte() * 2 - 1) * variar;
    for (let i = 0; i < 3; i++) this.cores.push(cor.r * luz, cor.g * luz, cor.b * luz);
  }

  triangulo(a: number[], b: number[], c: number[], tom: THREE.ColorRepresentation, variar?: number) {
    this.pontos.push(...a, ...b, ...c);
    this.pintar(tom, variar);
  }

  quadra(a: number[], b: number[], c: number[], d: number[], tom: THREE.ColorRepresentation, variar?: number) {
    this.triangulo(a, b, c, tom, variar);
    this.triangulo(a, c, d, tom, variar);
  }

  forma(
    geo: THREE.BufferGeometry,
    tom: THREE.ColorRepresentation,
    pos: [number, number, number],
    { escala = [1, 1, 1], giro = [0, 0, 0] }: { escala?: [number, number, number]; giro?: [number, number, number] } = {},
  ) {
    const solta = geo.index ? geo.toNonIndexed() : geo;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro)),
      new THREE.Vector3(...escala),
    );
    solta.applyMatrix4(m);
    const p = solta.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) this.pontos.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
      this.pintar(tom);
    }
    if (solta !== geo) solta.dispose();
    geo.dispose();
  }

  malha(material: THREE.MeshLambertMaterialParameters = {}, projeta = true) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pontos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.cores, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, ...material }));
    m.castShadow = projeta;
    m.receiveShadow = true;
    return m;
  }
}
