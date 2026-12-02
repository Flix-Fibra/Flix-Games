import * as THREE from 'three';
import { ANDARES, COLS, LARG_PARTE, PARTES, TILE, andarY, type Mapa } from '../logic';
import { bola, caixa, cilindro, juntar, malha, matBrilho, matCores, type Parte } from './formas';

/** profundidade (Z) das camadas: escada atrás, personagens no meio, peças do boneco na frente */
export const Z_PECA = 12;
export const Z_ESCADA = -26;
export const Z_BONECO = -14;
/** frente das tábuas (montinhos de neve e pingentes) */
const Z_FRENTE = 34;

const NEVE = 0xf2f6ff;
const NEVE_SOMBRA = 0xbfd3f0;
const CARVAO = 0x1c1c22;
const MADEIRA = 0x6b3f22;

// ---------------- peças do boneco de neve (16 fatias cada) ----------------

const cacheFatia = new Map<string, THREE.BufferGeometry>();

/** uma fatia (8 px) de uma peça; a base da fatia fica em y = 0 e ela é centrada em x = 0 */
export function geoFatia(tipo: number, i: number): THREE.BufferGeometry {
  const chave = `${tipo}-${i}`;
  const ja = cacheFatia.get(chave);
  if (ja) return ja;
  const u = ((i + 0.5) / PARTES) * 2 - 1;
  const r = Math.sqrt(1 - u * u);
  const w = LARG_PARTE + 0.02; // encosta na vizinha sem fresta
  const ps: Parte[] = [];
  const bloco = (y0: number, y1: number, d: number, cor: number) => ps.push([caixa(w, y1 - y0, d, 0, (y0 + y1) / 2, 0), cor]);
  switch (tipo) {
    case 0: {
      // base: em cima reto, embaixo arredondado
      const d = 34 * (0.55 + 0.45 * r);
      const fundo = 11 * (1 - r);
      bloco(fundo, fundo + 4, d * 0.96, NEVE_SOMBRA);
      bloco(fundo + 4, 27, d, NEVE);
      break;
    }
    case 1: {
      // tronco: botões de carvão e bracinhos de galho nas pontas
      const d = 30 * (0.6 + 0.4 * r);
      const e = 4 * (1 - r);
      bloco(e, e + 3, d * 0.96, NEVE_SOMBRA);
      bloco(e + 3, 22 - e, d, NEVE);
      if (i === 3 || i === 12) ps.push([bola(2.5, 0, 11, d / 2, 1, 1, 0.6, 6), CARVAO]);
      if (i === 7) ps.push([bola(2.5, 4, 11, d / 2, 1, 1, 0.6, 6), CARVAO]);
      if (i === 0 || i === 15) {
        const s = i === 0 ? 1 : -1;
        ps.push([cilindro(1, 1.5, 16, 0, 0, 0, 5).rotateZ(s * 1.05).translate(-s * 9, 15, 0), 0x5a3a22]);
        ps.push([cilindro(0.7, 0.9, 6, 0, 0, 0, 4).rotateZ(s * 0.3).translate(-s * 13, 21, 0), 0x5a3a22]);
      }
      break;
    }
    case 2: {
      // cachecol listrado, com a ponta caindo na frente
      const d = 36 * (0.62 + 0.38 * r);
      const e = 3 * (1 - r);
      const verm = i % 2 ? 0xc81e2a : 0xb01824;
      bloco(e, 5, d, verm);
      bloco(5, 7, d * 1.01, 0xf4f4f4);
      bloco(7, 9, d * 1.01, 0x1f7a3a);
      bloco(9, 11, d * 1.01, 0xf4f4f4);
      bloco(11, 18 - e, d, verm);
      if (i === 13) {
        ps.push([caixa(7, 12, 3, 0, -3, d / 2 + 1), 0xc81e2a]);
        ps.push([caixa(7, 2.5, 3.2, 0, -9.5, d / 2 + 1), 0xf4f4f4]);
      }
      break;
    }
    default: {
      // cabeça: cúpula de neve, olhos, nariz de cenoura, sorriso e cartola
      const d = 28 * (0.6 + 0.4 * r);
      const topo = 9 + 15 * r;
      bloco(0, 3, d * 0.96, NEVE_SOMBRA);
      bloco(3, topo, d, NEVE);
      const f = d / 2;
      if (i === 5 || i === 10) ps.push([bola(2.1, 0, 15, f, 1, 1.15, 0.6, 6), CARVAO]);
      if (i === 7) ps.push([new THREE.ConeGeometry(2.2, 10, 6).rotateX(Math.PI / 2).rotateY(0.75).translate(7, 11, f + 3.5), 0xff8a1f]);
      if (i >= 5 && i <= 10) ps.push([bola(1.1, 0, 5.5 + (i - 7.5) ** 2 * 0.22, f, 1, 1, 0.6, 5), CARVAO]);
      if (i >= 4 && i <= 11) ps.push([caixa(w, 2.4, 25, 0, 22.4, 0), CARVAO]);
      if (i >= 5 && i <= 10) {
        ps.push([caixa(w, 11, 17, 0, 29, 0), CARVAO]);
        ps.push([caixa(w, 2.6, 17.6, 0, 25.4, 0), 0xd4142c]);
      }
      if (i === 9) {
        ps.push([bola(1.6, -1.5, 26, 9.2, 1.4, 0.8, 0.6, 5), 0x1f7a3a]);
        ps.push([bola(1.2, 1.5, 26.4, 9.4, 1, 1, 1, 5), 0xd4142c]);
      }
    }
  }
  const g = juntar(ps);
  g.userData.fixa = true;
  cacheFatia.set(chave, g);
  return g;
}

// ---------------- andares e escadas ----------------

function aleat(semente: number): () => number {
  let s = semente >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** tábuas de madeira com neve em cima e pingentes de gelo na frente */
export function criarAndares(m: Mapa): THREE.Mesh {
  const ps: Parte[] = [];
  const rnd = aleat(7);
  for (let r = 0; r < ANDARES; r++) {
    const y = -andarY(r);
    let c = 0;
    while (c < COLS) {
      if (!m.temPiso(r, c)) {
        c++;
        continue;
      }
      const a = c;
      while (m.temPiso(r, c)) c++;
      const x0 = a * TILE;
      const w = (c - a) * TILE;
      ps.push([caixa(w, 8, 78, x0 + w / 2, y - 8, Z_FRENTE - 39), MADEIRA]);
      ps.push([caixa(w + 2, 4.5, 80, x0 + w / 2, y - 2.25, Z_FRENTE - 39), NEVE]);
      // fresta entre as tábuas
      for (let x = x0 + 16; x < x0 + w - 4; x += 32) ps.push([caixa(1.2, 7.6, 1, x, y - 8, Z_FRENTE + 0.1), 0x4a2a16]);
      // montinhos de neve na beirada e pingentes
      for (let x = x0 + 5; x < x0 + w - 3; x += 9 + rnd() * 7) {
        ps.push([bola(2.6 + rnd() * 1.6, x, y - 1, Z_FRENTE - 1, 1.4, 0.7, 0.8, 6), NEVE]);
        if (rnd() < 0.6) {
          const h = 4 + rnd() * 6;
          ps.push([new THREE.ConeGeometry(1.5, h, 5).rotateX(Math.PI).translate(x + 3, y - 12 - h / 2, Z_FRENTE - 2), 0xbfe3ff]);
        }
      }
    }
  }
  return malha(juntar(ps), matCores, false);
}

/** escadas de madeira entre os andares */
export function criarEscadas(m: Mapa): THREE.Mesh | null {
  const ps: Parte[] = [];
  for (let r = 0; r < ANDARES - 1; r++)
    for (let c = 0; c < COLS; c++) {
      if (!m.temEscada(r, c)) continue;
      const x = c * TILE + TILE / 2;
      const yTopo = -(andarY(r) - 6);
      const yBase = -andarY(r + 1);
      const h = yTopo - yBase;
      for (const s of [-1, 1]) ps.push([caixa(3, h, 3, x + s * 11, yBase + h / 2, Z_ESCADA), 0x8a5a32]);
      for (let yy = yBase + 8; yy < yTopo - 2; yy += 11) ps.push([caixa(20, 2.4, 2.6, x, yy, Z_ESCADA), 0xa8723f]);
    }
  if (!ps.length) return null;
  return malha(juntar(ps), matCores, false);
}

/** chão de neve onde ficam os trenós */
export function criarChao(): THREE.Mesh {
  const ps: Parte[] = [[caixa(2800, 60, 120, 320, -744, -20), NEVE]];
  const rnd = aleat(3);
  for (let x = -1080; x < 1720; x += 14 + rnd() * 20) ps.push([bola(6 + rnd() * 6, x, -715, 34 - rnd() * 30, 1.6, 0.5, 1, 6), NEVE]);
  return malha(juntar(ps), matCores, false);
}

// ---------------- trenó ----------------

let geoTreno: THREE.BufferGeometry | null = null;

/** trenó vermelho com frisos dourados; origem embaixo, no meio, em cima do patim */
export function criarTreno(): { grupo: THREE.Group; mat: THREE.MeshLambertMaterial } {
  if (!geoTreno) {
    const s = new THREE.Shape();
    s.moveTo(-72, 6);
    s.lineTo(58, 6);
    s.quadraticCurveTo(76, 6, 77, 24);
    s.quadraticCurveTo(78, 37, 69, 37);
    s.quadraticCurveTo(62, 36, 63, 28);
    s.lineTo(-66, 28);
    s.lineTo(-71, 33);
    s.lineTo(-76, 31);
    s.lineTo(-72, 6);
    const corpo = new THREE.ExtrudeGeometry(s, { depth: 44, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 1, curveSegments: 6 }).translate(
      0,
      0,
      -22,
    );
    const OURO = 0xf2c230;
    const patim = (z: number) => {
      const c = new THREE.CatmullRomCurve3(
        [
          [-74, 1],
          [60, 1],
          [76, 2],
          [84, 9],
          [82, 16],
          [76, 15],
        ].map(([x, y]) => new THREE.Vector3(x!, y!, z)),
      );
      return new THREE.TubeGeometry(c, 30, 1.8, 6, false);
    };
    geoTreno = juntar([
      [corpo, 0xc0142a],
      [caixa(134, 2.2, 1.2, -3, 25, 23.7), OURO],
      [caixa(134, 2.2, 1.2, -3, 9, 23.7), OURO],
      [patim(17), OURO],
      [patim(-17), OURO],
      ...[-50, 0, 48].flatMap((x): Parte[] => [
        [caixa(3, 6, 3, x, 4, 17), OURO],
        [caixa(3, 6, 3, x, 4, -17), OURO],
      ]),
      [new THREE.TorusGeometry(6, 2, 6, 12).translate(0, 17, 24), 0x1f7a3a],
      [bola(2.2, 0, 11.5, 25.5, 1.3, 1, 0.7, 6), 0xd4142c],
    ]);
    geoTreno.userData.fixa = true;
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const m = malha(geoTreno, mat);
  const grupo = new THREE.Group();
  grupo.add(m);
  return { grupo, mat };
}

// ---------------- itens bônus ----------------

export function criarBonus(tipo: number): THREE.Group {
  let ps: Parte[];
  if (tipo === 0)
    ps = [
      [cilindro(6, 5.5, 12, 0, 6, 0, 10), 0xc81e2a],
      [new THREE.TorusGeometry(3.4, 1.3, 5, 10).translate(6.5, 6.5, 0), 0xc81e2a],
      [bola(5.6, 0, 12.5, 0, 1, 0.6, 1, 8), 0xfaf3ea],
      [bola(2, 1, 15.5, 1, 1, 1, 1, 6), 0xffb3c8],
    ];
  else if (tipo === 1)
    ps = [
      [caixa(15, 13, 15, 0, 6.5, 0), 0x1f7a3a],
      [caixa(3, 13.4, 15.4, 0, 6.5, 0), 0xd4142c],
      [caixa(15.4, 13.4, 3, 0, 6.5, 0), 0xd4142c],
      [bola(3, -2.5, 15, 0, 1.2, 0.7, 0.7, 6), 0xd4142c],
      [bola(3, 2.5, 15, 0, 1.2, 0.7, 0.7, 6), 0xd4142c],
    ];
  else
    ps = [
      [caixa(9, 15, 7, 0, 11, 0), 0xd4142c],
      [caixa(12, 7, 7, 2, 3.5, 0), 0xd4142c],
      [caixa(11, 5, 8, 0, 20, 0), 0xf4f4f4],
      [cilindro(1.2, 1.2, 9, 3, 24, 0, 6).rotateZ(-0.3), 0xf4f4f4],
    ];
  const g = new THREE.Group();
  g.add(malha(juntar(ps)));
  return g;
}

// ---------------- vila ao fundo ----------------

/** céu, lua, estrelas e uma vila de casas com janelas acesas atrás dos andares */
export function criarFundo(tom: number): THREE.Group {
  const g = new THREE.Group();
  const rnd = aleat(11);
  // céu em degradê (não leva neblina nem luz)
  const ceu = new THREE.PlaneGeometry(3000, 1100, 1, 8);
  const topo = new THREE.Color(0x050a1e);
  // o tom da fase só tinge (multiplica): branco não muda nada
  const base = new THREE.Color(0x1a2a62).multiply(new THREE.Color(tom));
  const pos = ceu.getAttribute('position');
  const cores = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = (pos.getY(i) + 550) / 1100;
    const c = base.clone().lerp(topo, Math.pow(k, 0.8));
    cores.set([c.r, c.g, c.b], i * 3);
  }
  ceu.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  const mCeu = new THREE.Mesh(ceu, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  mCeu.position.set(320, -330, -700);
  g.add(mCeu);

  const est: number[] = [];
  for (let i = 0; i < 260; i++) est.push(-1080 + rnd() * 2800, -20 - rnd() * 420, -650);
  const geoEst = new THREE.BufferGeometry();
  geoEst.setAttribute('position', new THREE.Float32BufferAttribute(est, 3));
  g.add(new THREE.Points(geoEst, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2, sizeAttenuation: false, fog: false })));
  const lua = new THREE.Mesh(new THREE.CircleGeometry(26, 20), new THREE.MeshBasicMaterial({ color: 0xf3f0d8, fog: false }));
  lua.position.set(80, -70, -640);
  g.add(lua);

  // casas: duas fileiras
  const paredes = [0x3b2f45, 0x2e3550, 0x4a3530, 0x35404a, 0x523a3a];
  const ps: Parte[] = [];
  const janelas: Parte[] = [];
  for (const [z, esc] of [
    [-460, 1.25],
    [-300, 1],
  ] as const) {
    let x = -1100 + rnd() * 40;
    while (x < 1740) {
      const w = (60 + rnd() * 50) * esc;
      const h = (70 + rnd() * 90) * esc;
      const cx = x + w / 2;
      const chao = -735;
      ps.push([caixa(w, h, 40, cx, chao + h / 2, z), paredes[Math.floor(rnd() * paredes.length)]!]);
      const tri = new THREE.Shape();
      tri.moveTo(-w / 2 - 6, 0);
      tri.lineTo(w / 2 + 6, 0);
      tri.lineTo(0, w * 0.45);
      tri.lineTo(-w / 2 - 6, 0);
      ps.push([new THREE.ExtrudeGeometry(tri, { depth: 46, bevelEnabled: false }).translate(cx, chao + h, z - 23), 0xdfe8f5]);
      if (rnd() < 0.6) ps.push([caixa(9, 22, 9, cx + w * 0.22, chao + h + w * 0.2, z), 0x2a2228]);
      for (let jy = chao + h - 26 * esc; jy > chao + 14; jy -= 30 * esc)
        for (let jx = cx - w / 2 + 14 * esc; jx < cx + w / 2 - 8; jx += 24 * esc)
          if (rnd() < 0.7) janelas.push([caixa(9 * esc, 11 * esc, 1, jx, jy, z + 20.5), 0xffffff]);
      x += w + 8 + rnd() * 26;
    }
  }
  // pinheiro grande no meio, com estrela e luzinhas
  const PINHO = 0x1d4d3a;
  for (let k = 0; k < 4; k++) ps.push([new THREE.ConeGeometry(70 - k * 13, 80, 8).translate(330, -650 + k * 52, -380), PINHO]);
  ps.push([caixa(14, 30, 14, 330, -720, -380), 0x4a2a16]);
  const luzes: Parte[] = [[new THREE.OctahedronGeometry(10).translate(330, -455, -370), 0xffffff]];
  const coresLuz = [0xffd23a, 0xff5a5a, 0x7ad7ff, 0xffffff];
  for (let i = 0; i < 26; i++) {
    const k = rnd();
    const yy = -680 + k * 200;
    const raio = (1 - k) * 60 + 6;
    const ang = rnd() * Math.PI - Math.PI / 2;
    luzes.push([bola(3, 330 + Math.sin(ang) * raio, yy, -380 + Math.cos(ang) * raio * 0.9 + 6, 1, 1, 1, 5), coresLuz[i % 4]!]);
  }
  // as casas não clareiam junto com o resto: o material escurece para compensar a luz mais forte da cena
  const mCasas = new THREE.Mesh(juntar(ps), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: new THREE.Color(0.62, 0.62, 0.62) }));
  mCasas.receiveShadow = false;
  g.add(mCasas);
  g.add(new THREE.Mesh(juntar(janelas), matBrilho(0xffc25e)));
  g.add(new THREE.Mesh(juntar(luzes), new THREE.MeshBasicMaterial({ vertexColors: true })));
  return g;
}
