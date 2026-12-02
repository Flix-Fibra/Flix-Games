import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bola, caixa, capsula, cilindro, disco, juntar, malha, matBrilho, pivo, type Parte } from './formas';

/**
 * Personagens 3D feitos em código: poucas formas grandes, porque aparecem com ~45 px de altura.
 * Cada um tem um "modelo" (gira para o lado em que anda) e pivôs de braço/perna para animar.
 */
export type Pose = 'parado' | 'andar' | 'subir' | 'jogar' | 'pego' | 'vitoria' | 'amassado' | 'congelado' | 'carona';

export interface Personagem {
  raiz: THREE.Group;
  modelo: THREE.Group;
  pernas: THREE.Group[];
  bracos: THREE.Group[];
  /** como o corpo quica ao andar */
  jeito: 'humano' | 'pula' | 'gingado';
  /** quanto gira para o lado ao andar (o biscoito é chato: gira pouco para mostrar a cara) */
  giro: number;
  /** ângulo atual (vira devagar) */
  virar: number;
}

const PELE = 0xf5c7a1;
const BRANCO = 0xf4f4f4;
const PRETO = 0x1c1c22;

// ---------------- Papai Noel ----------------

export function criarNoel(): Personagem {
  const VERM = 0xd42a2a;
  const perna = () =>
    malha(
      juntar([
        [cilindro(3.6, 3.4, 7, 0, -3.5, 0, 8), VERM],
        [caixa(7, 5, 9, 0, -10.5, 1.5), PRETO],
      ]),
    );
  const braco = (lado: number) =>
    pivo(
      lado * 12,
      29,
      0,
      malha(
        juntar([
          [cilindro(3.2, 3.4, 9, 0, -4.5, 0, 8), VERM],
          [cilindro(3.7, 3.7, 2.4, 0, -9.6, 0, 8), BRANCO],
          [bola(3.3, 0, -12.2, 0, 1, 1, 1, 8), PRETO],
        ]),
      ),
    );
  const corpo = malha(
    juntar([
      [bola(12.5, 0, 22, 0, 1, 0.92, 0.88, 12), VERM],
      [cilindro(11.6, 11.6, 3, 0, 13, 0, 12).scale(1, 1, 0.9), BRANCO],
      [cilindro(12.7, 12.7, 3, 0, 21, 0, 12).scale(1, 1, 0.9), PRETO],
      [caixa(5, 4, 1.5, 0, 21, 11.4), 0xf2c230],
      [caixa(3, 8, 1.2, 0, 28, 9.8), BRANCO],
      [caixa(4, 4.5, 3, 11.5, 16.5, 3), 0x3a8dff],
    ]),
  );
  const cone = new THREE.ConeGeometry(7.5, 11, 8).translate(0, 5.5, 0).rotateZ(-0.4).translate(0, 14.5, 0);
  const cabeca = pivo(
    0,
    33,
    0,
    malha(
      juntar([
        [bola(8, 0, 7, 0, 1, 1, 1, 12), PELE],
        [new THREE.SphereGeometry(8.6, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5).scale(1.05, 1.15, 1).translate(0, 6.2, 0.9), BRANCO],
        [bola(2.4, -2.4, 5.6, 7.6, 1.4, 0.8, 0.8, 6), BRANCO],
        [bola(2.4, 2.4, 5.6, 7.6, 1.4, 0.8, 0.8, 6), BRANCO],
        [bola(1.8, 0, 7.4, 8.1, 1, 1, 1, 6), 0xf08f7a],
        [bola(1.15, -3, 9.6, 7.1, 1, 1.2, 1, 6), PRETO],
        [bola(1.15, 3, 9.6, 7.1, 1, 1.2, 1, 6), PRETO],
        [cilindro(8.7, 8.7, 3, 0, 13.5, 0, 12), BRANCO],
        [cone, VERM],
        [bola(2.7, 4.3, 24.6, 0, 1, 1, 1, 8), BRANCO],
      ]),
    ),
  );
  const pernas = [pivo(-4.5, 13, 0, perna()), pivo(4.5, 13, 0, perna())];
  const bracos = [braco(-1), braco(1)];
  for (const [i, b] of bracos.entries()) b.rotation.z = i ? 0.22 : -0.22;
  const modelo = new THREE.Group();
  modelo.add(corpo, cabeca, ...pernas, ...bracos);
  modelo.scale.setScalar(0.76);
  const raiz = new THREE.Group();
  raiz.add(modelo);
  return { raiz, modelo, pernas, bracos, jeito: 'humano', giro: 1.15, virar: 0 };
}

// ---------------- Biscoito de gengibre ----------------

export function criarBiscoito(): Personagem {
  const MASSA = 0xb5672c;
  const membro = (comp: number, glace: number): Parte[] => [
    [capsula(3.4, comp, 0, -comp / 2 - 1, 0).scale(1, 1, 0.75), MASSA],
    [caixa(7.4, 1.3, 5.6, 0, glace, 0), BRANCO],
  ];
  const perna = () => malha(juntar(membro(5, -7.5)));
  const braco = (lado: number) => {
    const b = pivo(lado * 7, 26, 0, malha(juntar(membro(6, -8))));
    b.rotation.z = lado * 0.95;
    return b;
  };
  const corpo = malha(
    juntar([
      [capsula(8, 6, 0, 20, 0).scale(1, 1, 0.45), MASSA],
      [disco(8.5, 7, 0, 33, 0, 14), MASSA],
      [bola(1.9, 0, 24.5, 3.8, 1, 1, 0.7, 6), 0xd4142c],
      [bola(1.9, 0, 19.5, 3.8, 1, 1, 0.7, 6), 0xd4142c],
      [bola(1.9, 0, 14.5, 3.8, 1, 1, 0.7, 6), 0xd4142c],
      [bola(1.5, -3, 34.5, 3.6, 1, 1, 0.6, 6), BRANCO],
      [bola(1.5, 3, 34.5, 3.6, 1, 1, 0.6, 6), BRANCO],
      [caixa(4, 1.2, 1, -3, 37.5, 3.7).rotateZ(0), BRANCO],
      [caixa(6.5, 1.3, 1, 0, 29.8, 3.7), BRANCO],
    ]),
  );
  // sobrancelhas bravas (inclinadas para o meio)
  const sob = (lado: number) => {
    const m = malha(juntar([[caixa(4.4, 1.3, 1, 0, 0, 0), BRANCO]]), undefined, false);
    m.position.set(lado * 3, 37.6, 3.8);
    m.rotation.z = lado * 0.45;
    return m;
  };
  const pernas = [pivo(-4.5, 11.6, 0, perna()), pivo(4.5, 11.6, 0, perna())];
  const bracos = [braco(-1), braco(1)];
  const modelo = new THREE.Group();
  modelo.add(corpo, sob(-1), sob(1), ...pernas, ...bracos);
  modelo.scale.setScalar(0.98);
  const raiz = new THREE.Group();
  raiz.add(modelo);
  return { raiz, modelo, pernas, bracos, jeito: 'humano', giro: 0.55, virar: 0 };
}

// ---------------- Bengala de doce ----------------

export function criarBengala(): Personagem {
  const curva = new THREE.CatmullRomCurve3(
    [
      [0, 5],
      [0, 22],
      [0.4, 34],
      [3, 40.5],
      [8, 43],
      [12.6, 40],
      [13.4, 34.5],
    ].map(([x, y]) => new THREE.Vector3(x! - 4, y!, 0)),
  );
  const tubo = new THREE.TubeGeometry(curva, 40, 3.8, 8, false);
  // listras diagonais vermelho e branco, pintadas por vértice
  const uv = tubo.getAttribute('uv');
  const n = uv.count;
  const cores = new Float32Array(n * 3);
  const verm = new THREE.Color(0xd4142c);
  const bran = new THREE.Color(0xf6f6f6);
  for (let i = 0; i < n; i++) {
    const c = Math.floor(uv.getX(i) * 13 + uv.getY(i)) % 2 ? verm : bran;
    cores.set([c.r, c.g, c.b], i * 3);
  }
  tubo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  tubo.deleteAttribute('uv');
  const tuboNI = tubo.toNonIndexed();
  const resto = juntar([
    [bola(3.8, -4, 5, 0, 1, 1, 1, 8), 0xf6f6f6],
    [bola(3.8, 9.4, 34.5, 0, 1, 1, 1, 8), 0xd4142c],
    // olhos bravos no gancho
    [bola(1.9, 1.6, 41.5, 3.4, 1, 1.15, 0.6, 6), BRANCO],
    [bola(1.9, 6.6, 42.8, 3.4, 1, 1.15, 0.6, 6), BRANCO],
    [bola(0.95, 2.1, 41.2, 4.4, 1, 1, 0.6, 6), PRETO],
    [bola(0.95, 7.1, 42.5, 4.4, 1, 1, 0.6, 6), PRETO],
    // luvas e botas
    [bola(2.7, -10, 21, 0, 1, 1, 1, 8), BRANCO],
    [bola(2.7, 2, 21, 0, 1, 1, 1, 8), BRANCO],
  ]);
  const geo = mergeGeometries([tuboNI, resto], false);
  if (!geo) throw new Error('bengala');
  const corpo = malha(geo);
  const bota = (lado: number) => pivo(lado * 3.4 - 4, 3, 0, malha(juntar([[bola(3, 0, -0.5, 1, 1.25, 0.8, 1.5, 8), 0xd4142c]])));
  const pernas = [bota(-1), bota(1)];
  const modelo = new THREE.Group();
  modelo.add(corpo, ...pernas);
  const raiz = new THREE.Group();
  raiz.add(modelo);
  return { raiz, modelo, pernas, bracos: [], jeito: 'pula', giro: 1, virar: 0 };
}

// ---------------- Fuligem, o duende do carvão ----------------

export function criarFuligem(): Personagem {
  const CARVAO = 0x2e2e36;
  const corpo = malha(
    juntar([
      [new THREE.IcosahedronGeometry(11, 0).scale(1, 0.95, 0.9).translate(0, 15, 0), CARVAO],
      [new THREE.ConeGeometry(3, 8, 5).rotateZ(1.05).translate(-11.5, 21, 0), CARVAO],
      [new THREE.ConeGeometry(3, 8, 5).rotateZ(-1.05).translate(11.5, 21, 0), CARVAO],
      // saco roxo nas costas com presente aparecendo
      [new THREE.IcosahedronGeometry(8, 1).scale(1, 1.1, 0.85).translate(0, 18, -10), 0x4b2a6a],
      [caixa(5.5, 5.5, 5.5, 2.5, 26.5, -9), 0xd4142c],
      [caixa(1.4, 5.8, 5.8, 2.5, 26.5, -9), 0xf2c230],
    ]),
  );
  const brasa = matBrilho(0xff7a1a);
  const brasas = new THREE.Mesh(
    juntar([
      [caixa(6, 1.3, 1, -4, 10, 9.6).rotateZ(0), 0xffffff],
      [caixa(5, 1.3, 1, 5, 8.5, 9.4), 0xffffff],
      [caixa(1.3, 5, 1, 8.5, 13, 8), 0xffffff],
      [caixa(1.3, 4, 1, -9, 15, 7), 0xffffff],
      [caixa(7, 1.2, 1, 0, 12.6, 10.2), 0xffffff],
    ]),
    brasa,
  );
  const olhos = new THREE.Mesh(
    juntar([
      [bola(2.9, -4.2, 18, 8.4, 1, 1.1, 0.6, 8), 0xffffff],
      [bola(2.9, 4.2, 18, 8.4, 1, 1.1, 0.6, 8), 0xffffff],
    ]),
    matBrilho(0xffd23a),
  );
  const pupilas = malha(
    juntar([
      [bola(1.1, -3.6, 18, 10.2, 1, 1.4, 0.5, 6), PRETO],
      [bola(1.1, 4.8, 18, 10.2, 1, 1.4, 0.5, 6), PRETO],
    ]),
    undefined,
    false,
  );
  const perna = () => malha(juntar([[cilindro(2.2, 2.2, 4, 0, -2, 0, 6), CARVAO], [caixa(5, 2.4, 6, 0, -4.6, 1.2), 0x1a1a20]]));
  const braco = (lado: number) => {
    const b = pivo(lado * 9.5, 13, 0, malha(juntar([[capsula(2, 4, 0, -3.5, 0), CARVAO]])));
    b.rotation.z = lado * 0.5;
    return b;
  };
  const pernas = [pivo(-4, 5.8, 0, perna()), pivo(4, 5.8, 0, perna())];
  const bracos = [braco(-1), braco(1)];
  const modelo = new THREE.Group();
  modelo.add(corpo, brasas, olhos, pupilas, ...pernas, ...bracos);
  modelo.scale.setScalar(1.3);
  const raiz = new THREE.Group();
  raiz.add(modelo);
  return { raiz, modelo, pernas, bracos, jeito: 'gingado', giro: 0.9, virar: 0 };
}

// ---------------- animação ----------------

/** vira o personagem: de lado mostrando um pouco do rosto; de costas na escada */
function anguloAlvo(pose: Pose, lado: number, giro: number): number {
  if (pose === 'subir') return Math.PI;
  if (pose === 'vitoria' || pose === 'amassado') return 0;
  if (pose === 'parado' || pose === 'congelado' || pose === 'carona') return lado * Math.min(0.55, giro);
  return lado * giro;
}

/**
 * Põe o personagem na pose do momento.
 * fase: distância andada (px) para o ciclo de passos; t: tempo no estado (s).
 */
export function animar(p: Personagem, pose: Pose, lado: number, fase: number, t: number, dt: number): void {
  const m = p.modelo;
  const alvo = anguloAlvo(pose, lado, p.giro);
  // gira pelo caminho mais curto
  let d = alvo - p.virar;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  p.virar += d * Math.min(1, dt * 14);
  m.rotation.set(0, p.virar, 0);
  m.position.set(0, 0, 0);
  const s0 = m.userData.escala ?? (m.userData.escala = m.scale.x);
  m.scale.set(s0, s0, s0);
  const ph = fase * 0.2;
  const balanco = Math.sin(ph);
  const [pe, pd] = p.pernas;
  const [be, bd] = p.bracos;
  const zera = () => {
    for (const g of p.pernas) g.rotation.x = 0;
    for (const g of p.bracos) g.rotation.x = 0;
  };
  zera();

  switch (pose) {
    case 'andar':
      if (p.jeito === 'pula') {
        m.position.y = Math.abs(Math.sin(ph * 0.8)) * 5 * s0;
        const k = 1 + Math.cos(ph * 1.6) * 0.08;
        m.scale.set(s0 / Math.sqrt(k), s0 * k, s0 / Math.sqrt(k));
      } else {
        if (pe) pe.rotation.x = balanco * 0.7;
        if (pd) pd.rotation.x = -balanco * 0.7;
        if (be) be.rotation.x = -balanco * 0.6;
        if (bd) bd.rotation.x = balanco * 0.6;
        m.position.y = Math.abs(Math.cos(ph)) * 1.2;
        if (p.jeito === 'gingado') m.rotation.z = balanco * 0.12;
      }
      break;
    case 'subir': {
      const s = Math.sin(fase * 0.26);
      if (pe) pe.rotation.x = Math.max(0, s) * 0.9;
      if (pd) pd.rotation.x = Math.max(0, -s) * 0.9;
      if (be) be.rotation.x = -2.5 - Math.max(0, -s) * 0.4;
      if (bd) bd.rotation.x = -2.5 - Math.max(0, s) * 0.4;
      if (p.jeito === 'pula') m.position.y = Math.abs(s) * 3;
      break;
    }
    case 'jogar':
      if (bd) bd.rotation.x = -1.7;
      if (be) be.rotation.x = 0.3;
      break;
    case 'vitoria': {
      const pulo = Math.abs(Math.sin(t * 7));
      m.position.y = pulo * 7;
      if (be) be.rotation.x = -2.9;
      if (bd) bd.rotation.x = -2.9;
      break;
    }
    case 'pego': {
      // gira rápido e cai de costas
      if (t < 1.2) m.rotation.y = p.virar + t * 14;
      else {
        const k = Math.min(1, (t - 1.2) / 0.3);
        m.rotation.x = -k * Math.PI / 2;
        m.position.z = -k * 4;
        if (be) be.rotation.x = -2.6 * k;
        if (bd) bd.rotation.x = -2.6 * k;
      }
      break;
    }
    case 'amassado':
      m.scale.set(s0 * 1.45, s0 * 0.22, s0 * 1.2);
      break;
    case 'parado':
    case 'carona':
    case 'congelado':
      m.position.y = pose === 'parado' ? Math.sin(t * 3) * 0.4 : 0;
      break;
  }
}
