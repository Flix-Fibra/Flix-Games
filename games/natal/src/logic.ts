/**
 * Regras do Sleigh Stack, sem Phaser (testadas em logic.test.ts). Coordenadas em px da área de jogo (640 x 720).
 * - Noel e inimigos andam presos à grade: na horizontal só em cima de um andar, na vertical só no centro de escada.
 * - Cada peça do boneco tem 4 partes; quando o Noel pisa nas 4, ela cai até o próximo andar com piso embaixo
 *   dela (ou no trenó). Se bater numa peça parada, essa também cai (reação em cadeia).
 * - Peça caindo esmaga inimigo. Inimigo em cima da peça na hora em que ela solta vai junto e faz a peça cair
 *   um andar a mais por inimigo.
 * - Pó mágico congela inimigo por 3 s (dá para passar por ele).
 */
import { NIVEIS, type Nivel, type TipoInimigo } from './levels';

export const TILE = 32;
export const COLS = 20;
export const LARGURA = COLS * TILE;
export const ALTURA = 720;
export const ANDARES = 6;
export const PRIMEIRO_ANDAR = 90;
export const ENTRE_ANDARES = 88;
/** base (fundo) da primeira peça no trenó */
export const FUNDO_TRENO = 700;
export const PASSO_PILHA = 19;
export const AFUNDA = 4;
/** partes de cada peça (8 px cada): todas precisam ser pisadas para ela cair */
export const PARTES = 16;
export const LARG_PARTE = (4 * TILE) / PARTES;
/** meia largura do pé do Noel (marca as partes que ele cobre) */
const PE = 10;
export const PO_BONECO = 1;
export const PO_BONUS = 2;

export const VIDAS = 3;
export const PO_INICIAL = 5;
export const PO_MAX = 9;
export const CONGELA = 3;
export const VEL_NOEL = 100;
export const VEL_QUEDA = 260;
export const PECAS_POR_BONUS = 10;
export const BONUS_DURA = 9;

export const andarY = (r: number) => PRIMEIRO_ANDAR + r * ENTRE_ANDARES;
export const colX = (c: number) => c * TILE + TILE / 2;
/** base da peça parada num andar (um pouco para dentro da tábua) */
export const pecaY = (r: number) => andarY(r) + 6;

export type Dir = 'L' | 'R' | 'U' | 'D';
export const OPOSTA: Record<Dir, Dir> = { L: 'R', R: 'L', U: 'D', D: 'U' };

export interface Entrada {
  h: -1 | 0 | 1;
  v: -1 | 0 | 1;
  /** apertou o pó neste quadro */
  po: boolean;
}

/** 0 = base, 1 = tronco, 2 = cachecol, 3 = cabeça */
export type TipoPeca = 0 | 1 | 2 | 3;

export interface Peca {
  id: number;
  boneco: number;
  tipo: TipoPeca;
  /** canto esquerdo */
  x: number;
  /** base da peça */
  y: number;
  /** partes já pisadas (PARTES) */
  pisadas: boolean[];
  estado: 'parada' | 'caindo' | 'treno';
  /** andar onde está parada (ou de onde saiu, caindo) */
  r: number;
  /** andares a mais que ainda vai passar direto (peso dos inimigos) */
  extra: number;
  /** inimigos que estão descendo junto */
  carona: number[];
  /** quantos inimigos esta queda já esmagou */
  esmagados: number;
  /** quique ao pousar (s) */
  quique: number;
  /** já disparou a peça de baixo neste andar */
  bateu: number;
}

export interface Inimigo {
  id: number;
  tipo: TipoInimigo;
  x: number;
  y: number;
  dir: Dir;
  estado: 'espera' | 'anda' | 'congelado' | 'carona' | 'amassado' | 'fora';
  t: number;
  entrada: number;
  /** passos andados (anima) */
  passo: number;
}

export interface Noel {
  x: number;
  y: number;
  olhar: Dir;
  /** lado para onde olha na horizontal (desenho) */
  lado: -1 | 1;
  passo: number;
  andando: boolean;
  naEscada: boolean;
  /** tempo do gesto de jogar pó */
  jogando: number;
}

export interface Nuvem {
  x: number;
  y: number;
  dir: Dir;
  t: number;
}

export interface Bonus {
  x: number;
  y: number;
  tipo: number;
  t: number;
}

export type Evento =
  | { tipo: 'pisou' }
  | { tipo: 'soltou'; peca: Peca }
  | { tipo: 'pousou'; peca: Peca; noTreno: boolean }
  | { tipo: 'pontos'; x: number; y: number; valor: number }
  | { tipo: 'esmagou' }
  | { tipo: 'po' }
  | { tipo: 'sem-po' }
  | { tipo: 'congelou' }
  | { tipo: 'bonus-aparece' }
  | { tipo: 'bonus' }
  | { tipo: 'boneco-completo'; boneco: number }
  | { tipo: 'pego' }
  | { tipo: 'fase-completa' }
  | { tipo: 'fim' };

/** Mapa de uma fase já interpretado. */
export class Mapa {
  readonly piso: boolean[][];
  readonly escada: boolean[][];
  constructor(readonly nivel: Nivel) {
    this.piso = nivel.andares.map((l) => [...l].map((ch) => ch === '='));
    this.escada = nivel.escadas.map((l) => [...l].map((ch) => ch === 'H'));
  }
  temPiso(r: number, c: number): boolean {
    return this.piso[r]?.[c] ?? false;
  }
  /** escada entre o andar r e o r + 1 */
  temEscada(r: number, c: number): boolean {
    return this.escada[r]?.[c] ?? false;
  }
  /** andares onde uma peça do boneco que começa na coluna `col` fica parada (piso embaixo das 4 colunas) */
  vagas(col: number): number[] {
    const v: number[] = [];
    for (let r = 0; r < ANDARES; r++) if ([0, 1, 2, 3].every((i) => this.temPiso(r, col + i))) v.push(r);
    return v;
  }
  /** andar em que está um ponto (pé), ou -1 se está entre andares */
  andarEm(y: number): number {
    for (let r = 0; r < ANDARES; r++) if (Math.abs(y - andarY(r)) < 0.01) return r;
    return -1;
  }
  /** pontas do trecho de piso que contém a coluna c no andar r (centros das colunas) */
  trecho(r: number, c: number): [number, number] {
    let a = c;
    let b = c;
    while (this.temPiso(r, a - 1)) a--;
    while (this.temPiso(r, b + 1)) b++;
    return [colX(a), colX(b)];
  }
}

const colDe = (x: number) => Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE)));

export interface Opcoes {
  fase?: number;
  /** sorteio (testes passam um fixo) */
  aleatorio?: () => number;
}

export class Jogo {
  fase = 0;
  mapa!: Mapa;
  pontos = 0;
  vidas = VIDAS;
  po = PO_INICIAL;
  noel!: Noel;
  pecas: Peca[] = [];
  inimigos: Inimigo[] = [];
  nuvens: Nuvem[] = [];
  bonus: Bonus | null = null;
  /** 'joga' | 'pego' (animação de perder vida) | 'vitoria' (fase completa) | 'fim' */
  estado: 'joga' | 'pego' | 'vitoria' | 'fim' = 'joga';
  tEstado = 0;
  tempo = 0;
  quedas = 0;
  bonusDados = 0;
  eventos: Evento[] = [];
  private rnd: () => number;

  constructor(op: Opcoes = {}) {
    this.rnd = op.aleatorio ?? Math.random;
    this.iniciarFase(op.fase ?? 0);
  }

  get nivel(): Nivel {
    return NIVEIS[this.fase % NIVEIS.length]!;
  }

  /** volta da lista de fases (fica mais rápido a cada volta) */
  get volta(): number {
    return Math.floor(this.fase / NIVEIS.length);
  }

  velInimigo(tipo: TipoInimigo, naEscada: boolean): number {
    const base = Math.min(108, 72 + this.fase * 4 + this.volta * 6);
    const t = tipo === 'bengala' && naEscada ? 1.25 : tipo === 'fuligem' ? 1.05 : 1;
    return base * t;
  }

  iniciarFase(f: number): void {
    this.fase = f;
    this.mapa = new Mapa(this.nivel);
    this.pecas = [];
    let id = 0;
    this.nivel.bonecos.forEach((b, bi) => {
      b.andares.forEach((r, k) => {
        this.pecas.push({
          id: id++,
          boneco: bi,
          tipo: (3 - k) as TipoPeca,
          x: b.col * TILE,
          y: pecaY(r),
          pisadas: Array<boolean>(PARTES).fill(false),
          estado: 'parada',
          r,
          extra: 0,
          carona: [],
          esmagados: 0,
          quique: 0,
          bateu: -1,
        });
      });
    });
    this.quedas = 0;
    this.bonusDados = 0;
    this.bonus = null;
    this.posicionar();
    this.estado = 'joga';
    this.tEstado = 0;
  }

  /** Noel e inimigos nas posições de início (as peças ficam onde estão). */
  posicionar(): void {
    const ini = this.nivel.inicio;
    this.noel = { x: colX(ini.col), y: andarY(ini.r), olhar: 'R', lado: 1, passo: 0, andando: false, naEscada: false, jogando: 0 };
    this.nuvens = [];
    this.inimigos = this.nivel.inimigos.map((tipo, i) => ({
      id: i,
      tipo,
      x: 0,
      y: 0,
      dir: 'R' as Dir,
      estado: 'espera' as const,
      t: 1.5 + i * 2.5,
      entrada: i % this.nivel.entradas.length,
      passo: 0,
    }));
    for (const p of this.pecas) p.carona = [];
  }

  atualizar(dt: number, ent: Entrada): void {
    this.eventos = [];
    this.tempo += dt;
    if (this.estado === 'fim') return;
    if (this.estado === 'pego') {
      this.tEstado -= dt;
      if (this.tEstado <= 0) {
        this.vidas--;
        if (this.vidas <= 0) {
          this.estado = 'fim';
          this.eventos.push({ tipo: 'fim' });
        } else {
          this.posicionar();
          this.estado = 'joga';
        }
      }
      return;
    }
    if (this.estado === 'vitoria') {
      this.tEstado -= dt;
      if (this.tEstado <= 0) this.iniciarFase(this.fase + 1);
      return;
    }
    this.moverNoel(dt, ent);
    if (ent.po) this.jogarPo();
    this.pisar();
    this.atualizarPecas(dt);
    this.atualizarInimigos(dt);
    this.atualizarNuvens(dt);
    this.atualizarBonus(dt);
    this.verPego();
    if (this.estado === 'joga' && this.pecas.every((p) => p.estado === 'treno')) {
      this.estado = 'vitoria';
      this.tEstado = 2.6;
      this.eventos.push({ tipo: 'fase-completa' });
    }
  }

  // ---------- movimento na grade (Noel e inimigos usam as mesmas regras) ----------

  /** escada que dá para pegar daqui na direção v (-1 sobe, 1 desce), com tolerância em x; devolve a coluna */
  private escadaPerto(x: number, y: number, v: -1 | 1, tol: number): number {
    const r = this.mapa.andarEm(y);
    const c = colDe(x);
    for (const cc of [c, c - 1, c + 1]) {
      if (cc < 0 || cc >= COLS || Math.abs(x - colX(cc)) > tol) continue;
      if (r >= 0) {
        if (v < 0 ? this.mapa.temEscada(r - 1, cc) : this.mapa.temEscada(r, cc)) return cc;
      } else if (Math.abs(x - colX(cc)) < 0.01) {
        return cc; // no meio da escada: sobe e desce à vontade
      }
    }
    return -1;
  }

  private moverNoel(dt: number, ent: Entrada): void {
    const n = this.noel;
    n.jogando = Math.max(0, n.jogando - dt);
    const anda = VEL_NOEL * dt;
    n.andando = false;
    const r = this.mapa.andarEm(n.y);
    if (ent.v !== 0) {
      const c = this.escadaPerto(n.x, n.y, ent.v, 9);
      if (c >= 0) {
        n.x = colX(c);
        n.olhar = ent.v < 0 ? 'U' : 'D';
        this.subirDescer(n, ent.v, anda);
        n.naEscada = true;
        n.andando = true;
        n.passo += anda;
        return;
      }
    }
    if (ent.h !== 0) {
      let rr = r;
      if (rr < 0) {
        // no meio da escada: só sai para o lado se estiver quase no andar
        for (let k = 0; k < ANDARES; k++) if (Math.abs(n.y - andarY(k)) <= 8) rr = k;
        if (rr < 0) return;
        n.y = andarY(rr);
      }
      const [a, b] = this.mapa.trecho(rr, colDe(n.x));
      const nx = Math.max(a, Math.min(b, n.x + ent.h * anda));
      if (nx !== n.x) {
        n.passo += Math.abs(nx - n.x);
        n.andando = true;
      }
      n.x = nx;
      n.lado = ent.h;
      n.olhar = ent.h < 0 ? 'L' : 'R';
      n.naEscada = false;
    }
    if (this.mapa.andarEm(n.y) >= 0 && !n.andando && ent.v === 0) n.naEscada = false;
  }

  /** anda na escada até `dist`, parando em cima do andar se a escada acabar ali */
  private subirDescer(o: { x: number; y: number }, v: -1 | 1, dist: number): void {
    const c = colDe(o.x);
    let y = o.y + v * dist;
    // pontos de parada: andares que a escada desta coluna alcança
    for (let r = 0; r < ANDARES; r++) {
      const ay = andarY(r);
      const cruzou = v < 0 ? o.y > ay && y <= ay : o.y < ay && y >= ay;
      if (!cruzou) continue;
      const continua = v < 0 ? this.mapa.temEscada(r - 1, c) : this.mapa.temEscada(r, c);
      if (!continua) {
        y = ay;
        break;
      }
    }
    o.y = y;
  }

  // ---------- pó mágico ----------

  private jogarPo(): void {
    const n = this.noel;
    if (n.jogando > 0.15) return;
    if (this.po <= 0) {
      this.eventos.push({ tipo: 'sem-po' });
      return;
    }
    this.po--;
    n.jogando = 0.35;
    const dir: Dir = n.naEscada && (n.olhar === 'U' || n.olhar === 'D') ? n.olhar : n.lado < 0 ? 'L' : 'R';
    this.nuvens.push({ x: n.x, y: n.y, dir, t: 0 });
    this.eventos.push({ tipo: 'po' });
  }

  /** área da nuvem: [x0, y0, x1, y1] */
  areaNuvem(nv: Nuvem): [number, number, number, number] {
    switch (nv.dir) {
      case 'R':
        return [nv.x + 6, nv.y - 40, nv.x + 62, nv.y];
      case 'L':
        return [nv.x - 62, nv.y - 40, nv.x - 6, nv.y];
      case 'U':
        return [nv.x - 22, nv.y - 96, nv.x + 22, nv.y - 40];
      case 'D':
        return [nv.x - 22, nv.y - 8, nv.x + 22, nv.y + 48];
    }
  }

  private atualizarNuvens(dt: number): void {
    for (const nv of this.nuvens) {
      nv.t += dt;
      const [x0, y0, x1, y1] = this.areaNuvem(nv);
      for (const e of this.inimigos) {
        if (e.estado !== 'anda' && e.estado !== 'congelado') continue;
        if (e.x + 12 > x0 && e.x - 12 < x1 && e.y > y0 && e.y - 36 < y1) {
          if (e.estado === 'anda') this.eventos.push({ tipo: 'congelou' });
          e.estado = 'congelado';
          e.t = CONGELA;
        }
      }
    }
    this.nuvens = this.nuvens.filter((nv) => nv.t < 0.45);
  }

  // ---------- peças ----------

  private pisar(): void {
    const n = this.noel;
    const r = this.mapa.andarEm(n.y);
    if (r < 0) return;
    for (const p of this.pecas) {
      if (p.estado !== 'parada' || p.r !== r) continue;
      if (n.x + PE <= p.x || n.x - PE >= p.x + 4 * TILE) continue;
      // marca as partes que ficam embaixo do pé
      const i0 = Math.max(0, Math.floor((n.x - PE - p.x) / LARG_PARTE));
      const i1 = Math.min(PARTES - 1, Math.floor((n.x + PE - 0.001 - p.x) / LARG_PARTE));
      let nova = false;
      for (let i = i0; i <= i1; i++)
        if (!p.pisadas[i]) {
          p.pisadas[i] = true;
          nova = true;
        }
      if (nova) {
        this.eventos.push({ tipo: 'pisou' });
        if (p.pisadas.every(Boolean)) this.soltar(p);
      }
    }
  }

  /** a peça começa a cair (inimigos em cima pegam carona e fazem ela cair mais andares) */
  private soltar(p: Peca): void {
    p.estado = 'caindo';
    p.extra = 0;
    p.carona = [];
    p.esmagados = 0;
    p.bateu = -1;
    this.quedas++;
    this.somar(50, p.x + 64, p.y - 30);
    this.eventos.push({ tipo: 'soltou', peca: p });
    // inimigos parados em cima da peça descem junto (cada um faz a peça cair um andar a mais)
    for (const e of this.inimigos) {
      if (e.estado !== 'anda' && e.estado !== 'congelado') continue;
      if (this.mapa.andarEm(e.y) !== p.r) continue;
      if (e.x < p.x || e.x > p.x + 4 * TILE) continue;
      e.estado = 'carona';
      p.carona.push(e.id);
    }
    p.extra = p.carona.length;
    if (this.quedas >= (this.bonusDados + 1) * PECAS_POR_BONUS && !this.bonus) {
      this.bonusDados++;
      const b = this.nivel.bonus;
      this.bonus = { x: colX(b.col), y: andarY(b.r), tipo: this.fase % 3, t: BONUS_DURA };
      this.eventos.push({ tipo: 'bonus-aparece' });
    }
  }

  /** próximo andar onde a peça para, abaixo de r (ou -1 = trenó) */
  private proximaVaga(p: Peca, r: number): number {
    for (const v of this.mapa.vagas(this.nivel.bonecos[p.boneco]!.col)) if (v > r) return v;
    return -1;
  }

  private alturaTreno(boneco: number, menos: Peca): number {
    const n = this.pecas.filter((q) => q !== menos && q.boneco === boneco && q.estado === 'treno').length;
    return FUNDO_TRENO - n * PASSO_PILHA;
  }

  private atualizarPecas(dt: number): void {
    for (const p of this.pecas) {
      p.quique = Math.max(0, p.quique - dt);
      if (p.estado !== 'caindo') continue;
      const antes = p.y;
      p.y += VEL_QUEDA * dt;
      let vaga = this.proximaVaga(p, p.r);
      // passa direto por andares vazios enquanto tiver peso extra
      while (vaga >= 0 && p.extra > 0 && pecaY(vaga) <= p.y && !this.pecaParadaEm(p.boneco, vaga)) {
        p.extra--;
        p.r = vaga;
        vaga = this.proximaVaga(p, p.r);
      }
      const alvo = vaga >= 0 ? pecaY(vaga) : this.alturaTreno(p.boneco, p);
      // bateu na peça parada de baixo: ela cai também
      if (vaga >= 0 && p.bateu !== vaga && p.y >= alvo - 18) {
        const de = this.pecaParadaEm(p.boneco, vaga);
        if (de) {
          p.bateu = vaga;
          this.soltar(de);
        }
      }
      // esmaga inimigos no caminho
      for (const e of this.inimigos) {
        if (e.estado !== 'anda' && e.estado !== 'congelado') continue;
        if (Math.abs(e.x - (p.x + 64)) > 72) continue;
        if (e.y - 30 < p.y && e.y > antes - 20 && e.y <= p.y + 6) {
          e.estado = 'amassado';
          e.t = 1.2;
          p.esmagados++;
          this.somar(500 * 2 ** (p.esmagados - 1), e.x, e.y - 30);
          this.eventos.push({ tipo: 'esmagou' });
        }
      }
      // inimigos de carona acompanham
      for (const id of p.carona) {
        const e = this.inimigos[id];
        if (e) {
          e.y = p.y - 6;
          e.x = Math.max(p.x + 8, Math.min(p.x + 120, e.x));
        }
      }
      if (p.y >= alvo) {
        p.y = alvo;
        p.quique = 0.18;
        p.pisadas = Array<boolean>(PARTES).fill(false);
        const noTreno = vaga < 0;
        if (noTreno) p.estado = 'treno';
        else {
          p.estado = 'parada';
          p.r = vaga;
        }
        if (p.carona.length) {
          const n = p.carona.length;
          this.somar(Math.min(16000, 1000 * 2 ** (n - 1)), p.x + 64, p.y - 40);
          for (const id of p.carona) {
            const e = this.inimigos[id];
            if (e) {
              e.estado = 'amassado';
              e.t = 1.2;
              e.y = noTreno ? p.y - 8 : andarY(vaga);
            }
          }
          this.eventos.push({ tipo: 'esmagou' });
          p.carona = [];
        }
        this.eventos.push({ tipo: 'pousou', peca: p, noTreno });
        if (noTreno && this.pecas.filter((q) => q.boneco === p.boneco && q.estado === 'treno').length === 4) {
          // boneco completo: ganha pó mágico
          this.po = Math.min(PO_MAX, this.po + PO_BONECO);
          this.eventos.push({ tipo: 'boneco-completo', boneco: p.boneco });
        }
      }
    }
  }

  pecaParadaEm(boneco: number, r: number): Peca | undefined {
    return this.pecas.find((q) => q.boneco === boneco && q.estado === 'parada' && q.r === r);
  }

  // ---------- inimigos ----------

  private atualizarInimigos(dt: number): void {
    for (const e of this.inimigos) {
      switch (e.estado) {
        case 'espera':
          e.t -= dt;
          if (e.t <= 0) this.entrar(e);
          break;
        case 'congelado':
          e.t -= dt;
          if (e.t <= 0) e.estado = 'anda';
          break;
        case 'amassado':
          e.t -= dt;
          if (e.t <= 0) {
            e.estado = 'fora';
            e.t = 3.5;
          }
          break;
        case 'fora':
          e.t -= dt;
          if (e.t <= 0) this.entrar(e);
          break;
        case 'anda':
          this.andarInimigo(e, dt);
          break;
        case 'carona':
          break;
      }
    }
  }

  private entrar(e: Inimigo): void {
    const ents = this.nivel.entradas;
    // entra pela ponta mais longe do Noel, para não nascer em cima dele
    const ordem = ents
      .map((en, i) => ({ i, d: Math.abs(colX(en.col) - this.noel.x) + Math.abs(andarY(en.r) - this.noel.y) }))
      .sort((a, b) => b.d - a.d);
    const escolha = ordem[(e.id + e.entrada) % Math.min(2, ordem.length)]!.i;
    e.entrada++;
    const en = ents[escolha]!;
    e.x = colX(en.col);
    e.y = andarY(en.r);
    e.dir = en.col < COLS / 2 ? 'R' : 'L';
    e.estado = 'anda';
  }

  /** para onde dá para ir a partir de um nó */
  private saidas(x: number, y: number): Dir[] {
    const r = this.mapa.andarEm(y);
    const c = colDe(x);
    const naColuna = Math.abs(x - colX(c)) < 0.01;
    const s: Dir[] = [];
    if (r >= 0) {
      if (this.mapa.temPiso(r, c - 1) || x > colX(c) + 0.01) s.push('L');
      if (this.mapa.temPiso(r, c + 1) || x < colX(c) - 0.01) s.push('R');
      if (naColuna && this.mapa.temEscada(r - 1, c)) s.push('U');
      if (naColuna && this.mapa.temEscada(r, c)) s.push('D');
    } else {
      s.push('U', 'D');
    }
    return s;
  }

  /** é um ponto de decisão (cruzamento, ponta de andar ou andar na escada)? */
  private ehNo(x: number, y: number): boolean {
    const r = this.mapa.andarEm(y);
    if (r < 0) return false;
    const c = colDe(x);
    if (Math.abs(x - colX(c)) > 0.01) return false;
    return (
      this.mapa.temEscada(r - 1, c) ||
      this.mapa.temEscada(r, c) ||
      !this.mapa.temPiso(r, c - 1) ||
      !this.mapa.temPiso(r, c + 1)
    );
  }

  private alvoDe(e: Inimigo): [number, number] {
    const n = this.noel;
    if (e.tipo === 'fuligem') {
      // tenta cortar o caminho: mira um pouco à frente do Noel
      const [a, b] = this.mapa.andarEm(n.y) >= 0 ? this.mapa.trecho(this.mapa.andarEm(n.y), colDe(n.x)) : [n.x, n.x];
      return [Math.max(a, Math.min(b, n.x + n.lado * 96)), n.y];
    }
    return [n.x, n.y];
  }

  private escolher(e: Inimigo): void {
    let ops = this.saidas(e.x, e.y);
    const semVolta = ops.filter((d) => d !== OPOSTA[e.dir]);
    if (semVolta.length) ops = semVolta;
    const [tx, ty] = this.alvoDe(e);
    const erra = e.tipo === 'biscoito' ? 0.18 : e.tipo === 'bengala' ? 0.12 : 0.06;
    if (this.rnd() < erra) {
      e.dir = ops[Math.floor(this.rnd() * ops.length)] ?? e.dir;
      return;
    }
    const nota = (d: Dir): number => {
      // distância de Manhattan depois de andar um pouco nessa direção (vertical vale um andar inteiro)
      const nx = e.x + (d === 'L' ? -TILE : d === 'R' ? TILE : 0);
      const ny = e.y + (d === 'U' ? -ENTRE_ANDARES : d === 'D' ? ENTRE_ANDARES : 0);
      let v = Math.abs(nx - tx) + Math.abs(ny - ty);
      if (e.tipo === 'bengala' && (d === 'U' || d === 'D')) v -= 12; // gosta de escada
      return v;
    };
    ops.sort((a, b) => nota(a) - nota(b));
    e.dir = ops[0] ?? e.dir;
  }

  private andarInimigo(e: Inimigo, dt: number): void {
    let resta = this.velInimigo(e.tipo, e.dir === 'U' || e.dir === 'D') * dt;
    e.passo += resta;
    let guarda = 0;
    if (this.ehNo(e.x, e.y) && !this.saidas(e.x, e.y).includes(e.dir)) this.escolher(e);
    while (resta > 0.0001 && guarda++ < 8) {
      const prox = this.proximoNo(e);
      const dist = Math.abs(prox[0] - e.x) + Math.abs(prox[1] - e.y);
      if (dist > resta) {
        if (e.dir === 'L') e.x -= resta;
        else if (e.dir === 'R') e.x += resta;
        else if (e.dir === 'U') e.y -= resta;
        else e.y += resta;
        resta = 0;
      } else {
        e.x = prox[0];
        e.y = prox[1];
        resta -= dist;
        this.escolher(e);
      }
    }
  }

  /** próximo nó na direção atual */
  private proximoNo(e: Inimigo): [number, number] {
    const r = this.mapa.andarEm(e.y);
    if (e.dir === 'L' || e.dir === 'R') {
      if (r < 0) return [e.x, e.y];
      const passo = e.dir === 'L' ? -1 : 1;
      let c = colDe(e.x);
      const rumoAoCentro = passo > 0 ? e.x < colX(c) - 0.01 : e.x > colX(c) + 0.01;
      if (!rumoAoCentro) c += passo;
      // anda coluna por coluna até um nó
      while (c >= 0 && c < COLS && this.mapa.temPiso(r, c)) {
        if (this.ehNo(colX(c), e.y)) return [colX(c), e.y];
        c += passo;
      }
      return [colX(Math.max(0, Math.min(COLS - 1, c - passo))), e.y];
    }
    const c = colDe(e.x);
    if (e.dir === 'U') {
      for (let k = ANDARES - 1; k >= 0; k--) if (andarY(k) < e.y - 0.01 && this.mapa.temEscada(k, c)) return [e.x, andarY(k)];
      return [e.x, e.y];
    }
    for (let k = 0; k < ANDARES; k++) if (andarY(k) > e.y + 0.01 && this.mapa.temEscada(k - 1, c)) return [e.x, andarY(k)];
    return [e.x, e.y];
  }

  // ---------- bônus, colisão, pontos ----------

  private atualizarBonus(dt: number): void {
    const b = this.bonus;
    if (!b) return;
    b.t -= dt;
    if (b.t <= 0) {
      this.bonus = null;
      return;
    }
    const n = this.noel;
    if (Math.abs(n.x - b.x) < 18 && Math.abs(n.y - b.y) < 4) {
      const valor = [500, 1000, 1500][b.tipo] ?? 500;
      this.somar(valor, b.x, b.y - 30);
      this.po = Math.min(PO_MAX, this.po + PO_BONUS);
      this.bonus = null;
      this.eventos.push({ tipo: 'bonus' });
    }
  }

  private verPego(): void {
    const n = this.noel;
    for (const e of this.inimigos) {
      if (e.estado !== 'anda') continue;
      if (Math.abs(e.x - n.x) < 18 && Math.abs(e.y - n.y) < 22) {
        this.estado = 'pego';
        this.tEstado = 1.8;
        this.eventos.push({ tipo: 'pego' });
        return;
      }
    }
  }

  private somar(valor: number, x: number, y: number): void {
    this.pontos += valor;
    this.eventos.push({ tipo: 'pontos', x, y, valor });
  }
}
