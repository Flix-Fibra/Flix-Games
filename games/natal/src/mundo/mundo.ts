import * as THREE from 'three';
import { FUNDO_TRENO, LARGURA, LARG_PARTE, PARTES, TILE, type Inimigo, type Jogo } from '../logic';
import { TELA_H, tela } from '../tela';
import { Z_BONECO, Z_PECA, criarAndares, criarBonus, criarChao, criarEscadas, criarFundo, criarTreno, geoFatia } from './cenario';
import { caixa, malha } from './formas';
import { animar, criarBengala, criarBiscoito, criarFuligem, criarNoel, type Personagem, type Pose } from './personagens';

/**
 * Desenho 3D do Sleigh Stack (Three.js), num canvas que ocupa a janela inteira. O placar, os textos e os
 * controles de toque são HTML por cima (ui.ts). As regras (logic.ts) não mudam: cada quadro lê o estado do
 * Jogo e posiciona os modelos.
 *
 * Câmera ortográfica de frente, um pouco de cima (ÂNGULO), com o plano z = 0 batendo com as coordenadas do
 * jogo: x do mundo = x do jogo, y do mundo = -y do jogo. A área de jogo fica no meio; o cenário vai até as
 * bordas da janela (tela.ts).
 */
const ANGULO = THREE.MathUtils.degToRad(13);
const TAN = Math.tan(ANGULO);
const DIST = 1000;
/** quanto a fatia pisada afunda no desenho (bem mais que no 2D, para dar para ver o que já foi pisado) */
const AFUNDA_3D = 10;
const COR_PISADA = new THREE.Color(0x9db4dc);
const BRANCO = new THREE.Color(0xffffff);

let renderer: THREE.WebGLRenderer | null = null;

function pegarRenderer(pai: HTMLElement): THREE.WebGLRenderer {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const c = renderer.domElement;
    c.style.position = 'absolute';
    c.style.left = '0';
    c.style.top = '0';
    c.style.display = 'block';
  }
  if (renderer.domElement.parentElement !== pai) pai.insertBefore(renderer.domElement, pai.firstChild);
  renderer.domElement.style.display = 'block';
  return renderer;
}

interface PecaVis {
  fatias: THREE.Mesh[];
  vis: number[];
  /** um material por fatia: a fatia pisada escurece */
  mats: THREE.MeshLambertMaterial[];
  boneco: number;
}

interface InimVis {
  p: Personagem;
  gelo: THREE.Mesh;
  lado: number;
}

/** flocos de neve caindo na frente do cenário (a tela toda) */
const FLOCOS = 120;
const Z_NEVE = 60;

export class Mundo3D {
  /** triângulo verde em cima do Noel (para achar ele rápido); some no título */
  mostrarSeta = true;
  private cena = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private r: THREE.WebGLRenderer;
  private nivel = new THREE.Group();
  private fundo: THREE.Group | null = null;
  private pecas = new Map<number, PecaVis>();
  private trenos: THREE.MeshLambertMaterial[] = [];
  private inimigos: InimVis[] = [];
  private noel: Personagem;
  private bonus: THREE.Group[] = [];
  private nuvens: THREE.Sprite[][] = [];
  private piscando = new Map<number, number>();
  private relogio = 0;
  private tremor = 0;
  private tamanho = '';
  private matGelo = new THREE.MeshLambertMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.5, depthWrite: false });
  private texPo: THREE.Texture;
  private seta: THREE.Mesh;
  private neve: THREE.Points;
  private neveDados: { v: number; f: number }[] = [];

  constructor(pai: HTMLElement) {
    this.r = pegarRenderer(pai);
    const ch = (TELA_H / 2) * Math.cos(ANGULO);
    this.camera = new THREE.OrthographicCamera(-tela.w / 2, tela.w / 2, ch, -ch, 10, 3000);
    // centro da tela = meio da área de jogo
    const alvo = new THREE.Vector3(LARGURA / 2, -TELA_H / 2, 0);
    this.camera.position.set(alvo.x, alvo.y + DIST * Math.sin(ANGULO), DIST * Math.cos(ANGULO));
    this.camera.lookAt(alvo);
    this.camera.userData.base = this.camera.position.clone();

    this.cena.fog = new THREE.Fog(0x0b1433, 1150, 1750);
    this.cena.add(new THREE.HemisphereLight(0xb8ccff, 0x4a3a5c, 2.3));
    this.cena.add(new THREE.AmbientLight(0xffe8d0, 0.8));
    const lua = new THREE.DirectionalLight(0xeef3ff, 2.3);
    lua.position.set(alvo.x - 260, alvo.y + 520, 420);
    lua.target.position.copy(alvo);
    lua.castShadow = true;
    lua.shadow.mapSize.set(1024, 1024);
    const sc = lua.shadow.camera;
    sc.left = -460;
    sc.right = 460;
    sc.top = 460;
    sc.bottom = -460;
    sc.near = 100;
    sc.far = 1600;
    lua.shadow.bias = -0.0015;
    lua.shadow.normalBias = 0.6;
    this.cena.add(lua, lua.target);
    this.cena.add(this.nivel);
    this.cena.add(criarChao());

    this.noel = criarNoel();
    this.cena.add(this.noel.raiz);
    for (let t = 0; t < 3; t++) {
      const b = criarBonus(t);
      b.visible = false;
      this.bonus.push(b);
      this.cena.add(b);
    }
    this.texPo = texturaPo();

    const geoSeta = new THREE.ConeGeometry(9, 15, 4).rotateX(Math.PI).rotateY(Math.PI / 4);
    this.seta = new THREE.Mesh(geoSeta, new THREE.MeshBasicMaterial({ color: 0x3dff6e, fog: false }));
    this.cena.add(this.seta);

    const pts = new Float32Array(FLOCOS * 3);
    for (let i = 0; i < FLOCOS; i++) {
      pts.set([LARGURA / 2 + (Math.random() - 0.5) * tela.w, -(Math.random() * TELA_H), Z_NEVE], i * 3);
      this.neveDados.push({ v: 18 + Math.random() * 28, f: Math.random() * 6 });
    }
    const geoNeve = new THREE.BufferGeometry();
    geoNeve.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.neve = new THREE.Points(
      geoNeve,
      new THREE.PointsMaterial({ map: this.texPo, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, fog: false }),
    );
    this.neve.frustumCulled = false;
    this.cena.add(this.neve);
  }

  /** monta andares, escadas, trenós, peças e inimigos da fase */
  montarFase(j: Jogo): void {
    liberar(this.nivel);
    for (const v of this.pecas.values()) for (const mat of v.mats) mat.dispose();
    this.nivel.clear();
    if (this.fundo) {
      liberar(this.fundo);
      this.cena.remove(this.fundo);
    }
    this.fundo = criarFundo(j.nivel.tom);
    this.cena.add(this.fundo);
    this.pecas.clear();
    this.trenos = [];
    this.inimigos = [];
    this.piscando.clear();

    this.nivel.add(criarAndares(j.mapa));
    const esc = criarEscadas(j.mapa);
    if (esc) this.nivel.add(esc);
    for (const b of j.nivel.bonecos) {
      const t = criarTreno();
      t.grupo.position.set(b.col * TILE + 64, -(FUNDO_TRENO + 14), Z_PECA);
      this.nivel.add(t.grupo);
      this.trenos.push(t.mat);
    }
    for (const p of j.pecas) {
      const mats = Array.from({ length: PARTES }, () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
      const fatias = mats.map((mat, i) => {
        const m = malha(geoFatia(p.tipo, i), mat);
        this.nivel.add(m);
        return m;
      });
      this.pecas.set(p.id, { fatias, vis: Array<number>(PARTES).fill(0), mats, boneco: p.boneco });
    }
    const fabricas = { biscoito: criarBiscoito, bengala: criarBengala, fuligem: criarFuligem };
    for (const e of j.inimigos) {
      const p = fabricas[e.tipo]();
      const gelo = malha(caixa(34, 44, 30, 0, 21, 0), this.matGelo, false);
      gelo.visible = false;
      p.raiz.add(gelo);
      p.raiz.visible = false;
      this.nivel.add(p.raiz);
      this.inimigos.push({ p, gelo, lado: 1 });
    }
  }

  piscar(boneco: number): void {
    this.piscando.set(boneco, this.relogio);
  }

  tremer(): void {
    this.tremor = 1;
  }

  atualizar(j: Jogo, dt: number, parado: boolean): void {
    this.relogio += dt;
    this.ajustarTamanho();
    for (const p of j.pecas) this.pecaVis(j, p.id, dt);
    this.piscarTrenos();
    j.inimigos.forEach((e, i) => {
      const v = this.inimigos[i];
      if (v) this.inimigoVis(e, v, dt);
    });
    this.noelVis(j, dt, parado);
    this.nuvensVis(j);
    this.bonusVis(j, dt);
    this.neveVis(dt);
    this.seta.visible = this.mostrarSeta && j.estado !== 'fim';
    pos(this.seta, j.noel.x, j.noel.y - 62 + Math.sin(j.tempo * 6) * 3);

    const cam = this.camera;
    const base = cam.userData.base as THREE.Vector3;
    cam.position.copy(base);
    if (this.tremor > 0) {
      this.tremor = Math.max(0, this.tremor - dt * 8);
      cam.position.x += (Math.random() - 0.5) * 3 * this.tremor;
      cam.position.y += (Math.random() - 0.5) * 3 * this.tremor;
    }
    this.r.render(this.cena, cam);
  }

  destruir(): void {
    liberar(this.nivel);
    if (this.fundo) liberar(this.fundo);
    liberar(this.cena);
    this.texPo.dispose();
    this.matGelo.dispose();
    this.r.domElement.style.display = 'none';
    this.tamanho = '';
  }

  // ---------- por quadro ----------

  /** o canvas 3D ocupa a janela; a câmera mostra a área de jogo no meio e o cenário até as bordas */
  private ajustarTamanho(): void {
    const chave = `${tela.larguraPx}|${tela.alturaPx}`;
    if (chave === this.tamanho) return;
    this.tamanho = chave;
    this.r.setSize(Math.max(1, tela.larguraPx), Math.max(1, tela.alturaPx));
    const ch = (tela.h / 2) * Math.cos(ANGULO);
    const c = this.camera;
    c.left = -tela.w / 2;
    c.right = tela.w / 2;
    c.top = ch;
    c.bottom = -ch;
    c.updateProjectionMatrix();
    (this.neve.material as THREE.PointsMaterial).size = Math.max(3, 5 * tela.k) * this.r.getPixelRatio();
  }

  private neveVis(dt: number): void {
    const p = this.neve.geometry.getAttribute('position') as THREE.BufferAttribute;
    const x0 = LARGURA / 2 - tela.w / 2;
    const topo = -tela.oy;
    const fundo = TELA_H + tela.oy;
    this.neveDados.forEach((n, i) => {
      n.f += dt;
      let x = p.getX(i) + Math.sin(n.f * 1.3) * 12 * dt;
      // y do jogo = -y do mundo (a neve fica na frente: compensa o ângulo da câmera)
      let y = -(p.getY(i) - Z_NEVE * TAN) + n.v * dt;
      if (y > fundo + 4 || x < x0 - 20 || x > x0 + tela.w + 20) {
        y = topo - 4;
        x = x0 + Math.random() * tela.w;
      }
      p.setXYZ(i, x, -y + Z_NEVE * TAN, Z_NEVE);
    });
    p.needsUpdate = true;
  }

  private pecaVis(j: Jogo, id: number, dt: number): void {
    const p = j.pecas.find((q) => q.id === id);
    const v = this.pecas.get(id);
    if (!p || !v) return;
    const quique = p.quique > 0 ? -Math.sin((p.quique / 0.18) * Math.PI) * 4 : 0;
    const balanca = p.estado === 'caindo' ? Math.sin(j.tempo * 30) : 0;
    const k = Math.min(1, dt * 14);
    v.fatias.forEach((m, i) => {
      const alvo = p.estado === 'parada' && p.pisadas[i] ? AFUNDA_3D : 0;
      v.vis[i]! += (alvo - v.vis[i]!) * k;
      if (Math.abs(alvo - v.vis[i]!) < 0.05) v.vis[i] = alvo;
      const onda = p.estado === 'caindo' ? balanca * Math.sin(i * 0.8) * 1.5 : 0;
      m.position.set(p.x + i * LARG_PARTE + LARG_PARTE / 2, -(p.y - 6 + v.vis[i]! + quique + onda), Z_PECA);
      v.mats[i]!.color.copy(BRANCO).lerp(COR_PISADA, v.vis[i]! / AFUNDA_3D);
    });
  }

  /** trenó com boneco completo pisca em verde, devagar, por 3 s */
  private piscarTrenos(): void {
    for (const [b, t0] of this.piscando) {
      const t = this.relogio - t0;
      const f = t >= 3 ? 0 : (1 - Math.cos(t * Math.PI * 2)) / 2;
      const mats = [this.trenos[b], ...[...this.pecas.values()].filter((v) => v.boneco === b).flatMap((v) => v.mats)];
      for (const m of mats) m?.emissive.setRGB(0.04 * f, 0.38 * f, 0.1 * f);
      if (t >= 3) this.piscando.delete(b);
    }
  }

  private inimigoVis(e: Inimigo, v: InimVis, dt: number): void {
    const raiz = v.p.raiz;
    v.gelo.visible = false;
    if (e.estado === 'espera' || e.estado === 'fora') {
      raiz.visible = false;
      return;
    }
    raiz.visible = true;
    if (e.dir === 'L') v.lado = -1;
    else if (e.dir === 'R') v.lado = 1;
    let pose: Pose;
    if (e.estado === 'amassado') pose = 'amassado';
    else if (e.estado === 'congelado') pose = 'congelado';
    else if (e.estado === 'carona') pose = 'carona';
    else pose = e.dir === 'U' || e.dir === 'D' ? 'subir' : 'andar';
    if (pose === 'congelado') {
      v.gelo.visible = true;
      const pisca = e.t < 0.8 && Math.floor(e.t * 10) % 2 === 1;
      v.gelo.scale.setScalar(pisca ? 0.9 : 1);
    }
    animar(v.p, pose, v.lado, e.passo, this.relogio, pose === 'congelado' ? 0 : dt);
    pos(raiz, e.x, e.y);
  }

  private noelVis(j: Jogo, dt: number, parado: boolean): void {
    const n = j.noel;
    let pose: Pose = 'parado';
    let t = this.relogio;
    if (j.estado === 'pego') {
      pose = 'pego';
      t = j.tEstado;
    } else if (j.estado === 'vitoria') {
      pose = 'vitoria';
      t = j.tEstado;
    } else if (n.jogando > 0) pose = 'jogar';
    else if (n.naEscada && (n.olhar === 'U' || n.olhar === 'D')) pose = 'subir';
    else if (n.andando && !parado) pose = 'andar';
    animar(this.noel, pose, n.lado, n.passo, t, dt);
    pos(this.noel.raiz, n.x, n.y);
  }

  private nuvensVis(j: Jogo): void {
    const ns = j.nuvens;
    while (this.nuvens.length < ns.length) {
      const l: THREE.Sprite[] = [];
      for (let i = 0; i < 14; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texPo, color: i % 3 ? 0xffffff : 0x9fdcff, transparent: true, depthWrite: false }));
        s.userData.fx = Math.random();
        s.userData.fy = Math.random();
        s.userData.fz = Math.random();
        this.cena.add(s);
        l.push(s);
      }
      this.nuvens.push(l);
    }
    this.nuvens.forEach((l, k) => {
      const nv = ns[k];
      for (const s of l) {
        s.visible = !!nv;
        if (!nv) continue;
        const [x0, y0, x1, y1] = j.areaNuvem(nv);
        const a = Math.min(1, nv.t / 0.25);
        const x = x0 + (x1 - x0) * s.userData.fx;
        const y = y0 + (y1 - y0) * s.userData.fy;
        const z = Z_BONECO + (s.userData.fz - 0.5) * 30;
        s.position.set(x, -y + z * TAN, z);
        s.scale.setScalar(10 + 16 * a);
        (s.material as THREE.SpriteMaterial).opacity = 0.95 * (1 - Math.max(0, (nv.t - 0.3) / 0.4));
      }
    });
  }

  private bonusVis(j: Jogo, dt: number): void {
    const b = j.bonus;
    this.bonus.forEach((g, i) => {
      const vis = !!b && b.tipo === i && (b.t > 2 || Math.floor(b.t * 8) % 2 === 0);
      g.visible = vis;
      if (!vis || !b) return;
      g.rotation.y += dt * 2.2;
      pos(g, b.x, b.y - 2 - Math.sin(j.tempo * 5) * 2);
    });
  }
}

/** põe um modelo com os pés no ponto (x, y) do jogo, compensando o ângulo da câmera */
function pos(o: THREE.Object3D, x: number, y: number, z = Z_BONECO): void {
  o.position.set(x, -y + z * TAN, z);
}

function liberar(o: THREE.Object3D): void {
  o.traverse((f) => {
    const m = f as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.fixa) m.geometry.dispose();
  });
}

/** bolinha macia para o pó mágico */
function texturaPo(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
