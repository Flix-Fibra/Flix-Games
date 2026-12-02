import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Peças de montar dos modelos 3D: tudo é feito de formas simples (caixa, bola, cilindro, cone)
 * com cor por vértice, juntadas numa geometria só por parte do corpo (uma chamada de desenho cada).
 * Unidade: 1 = 1 pixel da tela do jogo. Eixo Y para cima, Z para a câmera.
 */
export type Parte = [THREE.BufferGeometry, number];

export function juntar(partes: Parte[]): THREE.BufferGeometry {
  const gs = partes.map(([g0, cor]) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.deleteAttribute('uv');
    const c = new THREE.Color(cor);
    const n = g.getAttribute('position').count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const m = mergeGeometries(gs, false);
  if (!m) throw new Error('não deu para juntar as formas');
  for (const g of gs) g.dispose();
  return m;
}

export const caixa = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export const bola = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 10) =>
  new THREE.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.7))).scale(sx, sy, sz).translate(x, y, z);

export const cilindro = (rTopo: number, rBase: number, h: number, x = 0, y = 0, z = 0, seg = 10) =>
  new THREE.CylinderGeometry(rTopo, rBase, h, seg).translate(x, y, z);

/** cilindro deitado, de frente para a câmera (disco) */
export const disco = (r: number, d: number, x = 0, y = 0, z = 0, seg = 12) =>
  new THREE.CylinderGeometry(r, r, d, seg).rotateX(Math.PI / 2).translate(x, y, z);

export const capsula = (r: number, comp: number, x = 0, y = 0, z = 0) => new THREE.CapsuleGeometry(r, comp, 3, 8).translate(x, y, z);

/** material único dos modelos: cor por vértice, facetado (cara de low-poly) */
export const matCores = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
/** brilho próprio (janelas, brasas, olhos do Fuligem): não depende da luz */
export const matBrilho = (cor: number) => new THREE.MeshBasicMaterial({ color: cor });

export function malha(g: THREE.BufferGeometry, mat: THREE.Material = matCores, sombra = true): THREE.Mesh {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}

/** grupo com pivô num ponto (para girar braço, perna, cabeça) */
export function pivo(x: number, y: number, z: number, ...filhos: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const f of filhos) g.add(f);
  return g;
}
