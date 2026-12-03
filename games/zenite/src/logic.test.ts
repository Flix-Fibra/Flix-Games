import { describe, expect, it } from 'vitest';
import { ROOMS } from './levels';
import {
  SEM_ENTRADA, T, cabe, chegada, comAtalho, faseRelogio, noRelogio, soprar, ventos, marcas, naPorta, novoCorpo, passoCorpo, portas, sala, type Corpo, type Entrada,
  soprarVento, ventoAgora, DASH_PASSOS, naPolaridade, type Polaridade,
} from './logic';
import { ALCANCE_FAISCA, ANTENAS, CHEFE, CHEFE_HP, ECO, ENERGIA_MAX, GAVIAO, MURO, NUCLEO, ONDA, PARADO, PULSO_VEL, Partida, RAIO, RUIDO, blocoLevantado, calorDoBloco, etapaRuido } from './sim';

/** Salta a partir do chão de uma sala vazia e mede altura e distância. */
function medirPulo(segurar: number) {
  const s = sala('F1-5');
  const c = novoCorpo(12 * T, 11 * T); // vão entre as duas plataformas
  c.noChao = true;
  let alto = c.y;
  let passos = 0;
  do {
    passoCorpo(s, c, { ...SEM_ENTRADA, dir: true, pulo: passos < segurar, puloApertado: passos === 0 });
    alto = Math.min(alto, c.y);
    passos++;
  } while (!c.noChao && passos < 200);
  return { altura: 11 * T - alto, distancia: c.x - 12 * T };
}

type Alvo = (c: Corpo) => boolean;
const ACOES: (Omit<Entrada, 'puloApertado'> & { cor?: boolean })[] = [];
for (const lado of [0, -1, 1])
  for (const v of [0, -1, 1])
    for (const pulo of [false, true])
      ACOES.push({ esq: lado < 0, dir: lado > 0, cima: v < 0, baixo: v > 0, pulo });
// trocar de cor (no chão ou pulando, parada ou indo para um lado)
const ACOES_COR: (Omit<Entrada, 'puloApertado'> & { cor?: boolean })[] = [];
for (const lado of [0, -1, 1])
  for (const pulo of [false, true]) ACOES_COR.push({ esq: lado < 0, dir: lado > 0, cima: false, baixo: false, pulo, cor: true });
// com o Impulso: para um lado, pulando ou não
const ACOES_IMPULSO: (Omit<Entrada, 'puloApertado'> & { cor?: boolean })[] = [...ACOES];
for (const lado of [-1, 1])
  for (const pulo of [false, true])
    ACOES_IMPULSO.push({ esq: lado < 0, dir: lado > 0, cima: false, baixo: false, pulo, impulso: true });

interface Opcoes {
  gancho?: boolean;
  repique?: boolean;
  impulso?: boolean;
  alternador?: boolean;
  /** ponto para onde procurar primeiro (só acelera a busca) */
  rumo?: { x: number; y: number };
}

/**
 * Robô: procura, com a física do jogo (inclusive relógio e vento), uma sequência de botões que leve ao alvo.
 * Explora primeiro o que chegou mais perto do rumo.
 */
function alcanca(id: string, inicio: { x: number; y: number; naEscada?: boolean }, alvo: Alvo, o: Opcoes = {}): boolean {
  // atalho aberto: é assim que a sala fica depois da alavanca
  const base = comAtalho(sala(id), true);
  // a física vê a sala pela metade do relógio e pela polaridade
  const vistas = [0, 1].map((f) => ({
    R: naPolaridade(noRelogio(base, f as 0 | 1), 'R'), U: naPolaridade(noRelogio(base, f as 0 | 1), 'U'),
  }));
  const faixas = ventos(base);
  const temRelogio = noRelogio(base, 0) !== base;
  // na fase 4 ela já tem o Repique (da fase 3) e, depois da Plataforma de Manutenção, o Impulso
  const hab = { gancho: o.gancho ?? id >= 'F2', repique: o.repique ?? id >= 'F4', impulso: o.impulso ?? id >= 'F4-2' };
  // na fase 5 ela troca de cor (depois do Alternador da Sala de Polaridade)
  const alternador = o.alternador ?? id >= 'F5-2';
  const acoes = alternador ? [...(hab.impulso ? ACOES_IMPULSO : ACOES), ...ACOES_COR] : hab.impulso ? ACOES_IMPULSO : ACOES;
  // o vento muda com o tempo: o momento do ciclo entra na chave
  const cicloVento = base.vento && !base.vento.chefe ? base.vento.trechos.reduce((a, [, seg]) => a + Math.round(seg * 60), 0) : 0;
  const c0 = novoCorpo(inicio.x, inicio.y);
  c0.noChao = !inicio.naEscada;
  c0.naEscada = !!inicio.naEscada;
  type No = { c: Corpo; segurando: boolean; t: number; pol: Polaridade };
  const chave = ({ c, segurando, t, pol }: No) =>
    [Math.round(c.x / 4), Math.round(c.y / 4), Math.round(c.vy / 60), +c.naEscada, +c.noChao, +c.pulando, +segurando,
      +c.repicou, Math.round(c.impulso / 40), temRelogio ? (t % 180) / 6 : '', c.dash, +c.dashou,
      cicloVento ? Math.floor((t % cicloVento) / 10) : '', pol,
      c.cabo ? `${c.cabo.ax}:${Math.round(c.cabo.ang * 8)}:${Math.round(c.cabo.w)}` : ''].join();
  const baldes: No[][] = [];
  let menor = 0;
  const guardar = (n: No) => {
    const d = o.rumo ? Math.floor(Math.hypot(n.c.x - o.rumo.x, n.c.y - o.rumo.y) / 12) : 0;
    const b = d + Math.floor(n.t / 240);
    (baldes[b] ??= []).push(n);
    menor = Math.min(menor, b);
  };
  const raiz: No = { c: c0, segurando: false, t: 0, pol: 'R' };
  const vistos = new Set([chave(raiz)]);
  guardar(raiz);
  while (vistos.size < 700000) {
    while (menor < baldes.length && !baldes[menor]?.length) menor++;
    const atual = baldes[menor]?.pop();
    if (!atual) return false;
    for (const a of acoes) {
      const c = { ...atual.c, cabo: atual.c.cabo && { ...atual.c.cabo! } };
      let t = atual.t;
      const pol: Polaridade = a.cor ? (atual.pol === 'R' ? 'U' : 'R') : atual.pol;
      let achou = false;
      let fio = false;
      for (let p = 0; p < 6 && !achou && !fio; p++) {
        const s = vistas[faseRelogio(++t)]![pol];
        passoCorpo(s, c, { ...a, puloApertado: a.pulo && p === 0 && !atual.segurando, impulso: !!a.impulso && p === 0 }, hab);
        soprar(s, faixas, c);
        soprarVento(s, c, t);
        // fio e abismo: a busca não passa por eles
        const pe = s.tiles[Math.floor((c.y - 1) / T)]?.[Math.floor(c.x / T)];
        fio = pe === '^' || pe === '_';
        achou = !fio && alvo(c);
      }
      if (achou) return true;
      if (fio) continue;
      const no: No = { c, segurando: a.pulo, t, pol };
      const k = chave(no);
      if (!vistos.has(k)) {
        vistos.add(k);
        guardar(no);
      }
    }
  }
  return false;
}

// quem vem de um segredo ainda fechado chega atrás de uma barreira
const entradas = (id: string) => {
  const s = comAtalho(sala(id), true);
  const p = marcas(s, 'P')[0];
  if (p) return [{ x: (p.col + 0.5) * T, y: (p.lin + 1) * T }];
  return portas(id).filter((d) => !d.destino.endsWith('-S')).map((d) => chegada(s, [d.lin, d.col]));
};

describe('descer da plataforma', () => {
  const s = sala('F1-5'); // plataforma na linha 8, chão na linha 11
  const emPe = (x: number, lin: number) => {
    const c = novoCorpo(x * T, lin * T);
    c.noChao = true;
    return c;
  };

  it('seta para baixo atravessa a plataforma e para no chão', () => {
    const c = emPe(7, 8);
    for (let i = 0; i < 60; i++) passoCorpo(s, c, { ...SEM_ENTRADA, baixo: true });
    expect(c.y).toBe(11 * T);
    expect(c.noChao).toBe(true);
  });

  it('sem apertar nada continua em cima; no chão firme a seta não faz nada', () => {
    const alto = emPe(7, 8);
    const chao = emPe(14, 11);
    for (let i = 0; i < 30; i++) {
      passoCorpo(s, alto, SEM_ENTRADA);
      passoCorpo(s, chao, { ...SEM_ENTRADA, baixo: true });
    }
    expect(alto.y).toBe(8 * T);
    expect(chao.y).toBe(11 * T);
  });
});

describe('pulo', () => {
  it('segurando sobe 3 tiles e anda 4', () => {
    const m = medirPulo(99);
    expect(m.altura).toBeGreaterThanOrEqual(48);
    expect(m.altura).toBeLessThan(54);
    expect(m.distancia).toBeGreaterThanOrEqual(60);
    expect(m.distancia).toBeLessThan(70);
  });
  it('soltando cedo o pulo é baixo', () => {
    expect(medirPulo(1).altura).toBeLessThan(30);
  });
});

describe('mapas das fases 1 a 3', () => {
  it('toda sala tem as linhas do tamanho declarado e um tipo para cada inimigo', () => {
    for (const s of ROOMS) {
      expect(s.tiles.length, s.id).toBe(s.height);
      for (const l of s.tiles) expect(l.length, s.id).toBe(s.width);
      expect(marcas(s, 'EB').length, s.id).toBe(s.enemies.length);
    }
  });

  it('quem entra por uma porta aparece num espaço livre', () => {
    for (const s of ROOMS) for (const e of entradas(s.id)) expect(cabe(comAtalho(s, true), e.x, e.y), s.id).toBe(true);
  });

  // a porta atrás da parede rachada precisa do Impulso, que só vem na fase 4 (testado à parte)
  const fechada = (sala_: string, destino: string) => destino.endsWith('-S');
  // o item no alto à esquerda da Galeria só sai com o Repique, na fase 3
  const depois = (sala_: string, c: string) => sala_ === 'F2-3' && c === 'I';
  const casos = ROOMS.filter((s) => !s.id.endsWith('-S')).flatMap((s) => entradas(s.id).map((e, i) => ({ id: s.id, e, i })));

  it.each(casos)('$id, entrada $i: chega às passagens, aos itens, à repetidora e à alavanca', ({ id, e }) => {
    const s = comAtalho(sala(id), true);
    for (const p of portas(id)) {
      if (fechada(id, p.destino)) continue;
      const rumo = { x: (p.col + 0.5) * T, y: (p.lin + 1) * T };
      expect(alcanca(id, e, (c) => naPorta(s, c, p), { rumo }), `porta para ${p.destino}`).toBe(true);
    }
    for (const m of marcas(s, 'ISLK?')) {
      if (depois(id, m.c)) continue;
      const x = (m.col + 0.5) * T;
      const y = (m.lin + 1) * T;
      expect(alcanca(id, e, (c) => Math.abs(c.x - x) < 11 && Math.abs(c.y - y) < 4, { rumo: { x, y } }), `${m.c} em ${m.col},${m.lin}`).toBe(true);
    }
  }, 60000);

  it.each([['F2-3', 'F2-4'], ['F2-5', 'F2-6'], ['F2-6', 'F3-1']])('%s: sem o cabo não se chega à saída', (id, destino) => {
    const s = sala(id);
    const esquerda = portas(id).find((d) => d.col === 0)!;
    const p = portas(id).find((d) => d.destino === destino)!;
    expect(alcanca(id, chegada(s, [esquerda.lin, esquerda.col]), (c) => naPorta(s, c, p), { gancho: false })).toBe(false);
  }, 60000);

  it('o item alto da Galeria só sai com o Repique', () => {
    const s = sala('F2-3');
    const m = marcas(s, 'I')[0]!;
    const rumo = { x: (m.col + 0.5) * T, y: (m.lin + 1) * T };
    const pegou = (c: Corpo) => Math.abs(c.x - rumo.x) < 11 && Math.abs(c.y - rumo.y) < 4;
    const e = chegada(s, [8, 0]);
    expect(alcanca('F2-3', e, pegou, { rumo })).toBe(false);
    expect(alcanca('F2-3', e, pegou, { rumo, repique: true })).toBe(true);
  }, 120000);

  it('a parede rachada segura a porta do segredo', () => {
    const s = sala('F1-3');
    const p = portas('F1-3').find((d) => d.destino === 'F1-S')!;
    expect(alcanca('F1-3', entradas('F1-3')[0]!, (c) => naPorta(s, c, p))).toBe(false);
  }, 60000);
});

describe('partida', () => {
  const rodar = (j: Partida, n: number, c = PARADO) => {
    for (let i = 0; i < n; i++) j.passo(c);
  };

  it('o golpe acerta uma vez por ataque e derrota a Faísca', () => {
    const j = new Partida();
    const f = j.inimigos[0]!;
    j.corpo.x = f.x - 34;
    f.lado = 1;
    j.passo({ ...PARADO, golpeApertado: true });
    rodar(j, 30);
    expect(j.inimigos).toHaveLength(0);
    expect(j.pontos).toBe(100);
  });

  it('encadeia três comandos no chão e volta à estocada após o terceiro', () => {
    const j = new Partida();
    const apertar = () => j.passo({ ...PARADO, golpeApertado: true });
    apertar();
    for (const etapa of [1, 2]) {
      expect(j.etapaGolpe).toBe(etapa);
      rodar(j, 8 - j.golpe);
      expect(j.golpe).toBe(8);
      apertar();
      rodar(j, 18);
    }
    expect(j.etapaGolpe).toBe(3);
    rodar(j, 9);
    apertar();
    rodar(j, 18);
    expect(j.golpe).toBe(-1);
    apertar();
    expect(j.etapaGolpe).toBe(1);
  });

  it('aceita um toque logo após a recuperação e reinicia a sequência após uma pausa', () => {
    const j = new Partida();
    const apertar = () => j.passo({ ...PARADO, golpeApertado: true });
    apertar();
    rodar(j, 29);
    expect(j.golpe).toBe(-1);
    apertar();
    expect(j.etapaGolpe).toBe(2);
    rodar(j, 40);
    apertar();
    expect(j.etapaGolpe).toBe(1);
  });

  it('pulo e golpe juntos iniciam um ataque aéreo para o lado do salto', () => {
    const j = new Partida();
    j.corpo.lado = -1;
    const eventos = j.passo({ ...PARADO, pulo: true, puloApertado: true, golpeApertado: true });
    expect(eventos.map(e => e.tipo)).toEqual(expect.arrayContaining(['golpe', 'pulo']));
    expect(j.corpo.noChao).toBe(false);
    expect(j.corpo.vy).toBeLessThan(0);
    expect(j.etapaGolpe).toBe(0);
    rodar(j, 6, { ...PARADO, pulo: true });
    expect(j.caixaGolpe()?.x1).toBe(j.corpo.x);
  });

  it('segurar baixo no salto troca o ataque aéreo pelo mergulho e produz um único impacto', () => {
    const j = new Partida();
    j.passo({ ...PARADO, pulo: true, puloApertado: true, golpeApertado: true });
    rodar(j, 9, { ...PARADO, pulo: true });
    j.passo({ ...PARADO, baixo: true });
    expect(j.mergulho).toBe('queda');
    const alvo = j.inimigos[0]!;
    Object.assign(alvo, { x: j.corpo.x + 3, hp: 3 });
    let impactos = 0;
    for (let i = 0; i < 35; i++) {
      const eventos = j.passo({ ...PARADO, baixo: true });
      impactos += eventos.filter(e => e.tipo === 'impacto-solo').length;
      expect(eventos.some(e => e.tipo === 'pisao')).toBe(false);
    }
    expect(impactos).toBe(1);
    expect(alvo.hp).toBe(2);
    expect(j.corpo.noChao).toBe(true);
    expect(j.mergulho).toBeNull();
  });

  describe('onda de choque (pulo + baixo + golpe)', () => {
    /** salta, mergulha com golpe e para no passo em que bate no chão (a onda acabou de nascer) */
    function bater(j: Partida, comGolpe = true) {
      j.passo({ ...PARADO, pulo: true, puloApertado: true });
      rodar(j, 9, { ...PARADO, pulo: true });
      j.passo({ ...PARADO, pulo: true, baixo: true, golpeApertado: comGolpe });
      expect(j.mergulho).toBe('queda');
      for (let i = 0; i < 60 && j.mergulho === 'queda'; i++) j.passo({ ...PARADO, baixo: true });
      expect(j.mergulho).toBe('impacto');
    }
    function colocar(j: Partida, col: number, dy = 0) {
      const modelo = j.inimigos[0]!;
      const id = 900 + col;
      const i = { ...modelo, id, x: (col + 0.5) * T, y: j.ondas[0]!.lin * T - dy, hp: 5, dor: 0, vx: 0, fase: undefined };
      j.inimigos.push(i);
      return i;
    }

    it('nasce no bloco do impacto e alcança até 5 × a altura dela para os dois lados', () => {
      const j = new Partida();
      bater(j);
      const o = j.ondas[0]!;
      expect(o).toBeDefined();
      expect(o.esq).toBeLessThanOrEqual(Math.floor(ONDA.alcance / T));
      expect(o.dir).toBeLessThanOrEqual(Math.floor(ONDA.alcance / T));
      expect(o.esq + o.dir).toBeGreaterThan(0);
    });

    it('a onda leva 0,5 s do centro ao último bloco; cada bloco sobe e volta em 0,3 s', () => {
      const n = Math.floor(ONDA.alcance / T);
      const o = { col: 20, lin: 5, esq: n, dir: n, t: 0, atingidos: new Set<number>() };
      const ultimo = 20 + n;
      const levantados = (t: number) => { o.t = t; return [17, 19, 20, 21, 23, 25, 26].filter((c) => blocoLevantado(o, c)); };
      expect(n).toBe(5); // um terço do alcance antigo + 25 px
      expect(n * ONDA.passosPorBloco).toBe(30); // do centro ao último bloco: 0,5 s
      expect(ONDA.subida).toBe(18); // 0,3 s no ar
      expect(levantados(0)).toEqual([20]);
      expect(levantados(6)).toEqual([19, 20, 21]);
      expect(levantados(18)).toEqual([17, 19, 21, 23]);
      expect(levantados(30)).toEqual([17, 23, ultimo]);
      expect(levantados(47)).toEqual([ultimo]);
      expect(levantados(48)).toEqual([]);
      // ao subir, branco na hora; depois de descer, volta à cor em 0,3 s
      o.t = 1;
      expect(calorDoBloco(o, 20)).toBe(1);
      expect(calorDoBloco(o, 22)).toBe(0);
      o.t = ONDA.subida + ONDA.esfria / 2;
      expect(calorDoBloco(o, 20)).toBeCloseTo(0.5, 1);
      o.t = ONDA.subida + ONDA.esfria;
      expect(calorDoBloco(o, 20)).toBe(0);
      o.t = 0;
      expect(blocoLevantado(o, ultimo + 1)).toBe(false); // além do alcance
      expect(ONDA.alcance).toBeCloseTo((5 * 28 * 1.25) / 3 + 25);
    });

    it('joga 20 px para cima quem está no chão no alcance; fica travado 0,4 s no alto, sem machucar, e é derrotado lá', () => {
      const j = new Partida();
      bater(j);
      const o = j.ondas[0]!;
      const lado = o.dir >= 3 ? 1 : -1;
      expect(lado > 0 ? o.dir : o.esq).toBeGreaterThanOrEqual(3);
      const perto = colocar(j, o.col + lado * 3);
      const noAr = colocar(j, o.col + lado * 2, 20);
      const fora = colocar(j, o.col + lado * (Math.floor(ONDA.alcance / T) + 3));
      for (let n = 0; n < 4 * ONDA.passosPorBloco && !perto.arremesso; n++) j.passo(PARADO);
      expect(perto.arremesso).toBeDefined();
      rodar(j, ONDA.voo + 2);
      const topo = o.lin * T - ONDA.arremesso;
      expect(perto.y).toBeCloseTo(topo, 5);
      expect(noAr.arremesso).toBeUndefined();
      // travado: a heroína encosta nele e não se machuca (os outros inimigos saem da sala para não atrapalhar)
      j.inimigos = j.inimigos.filter((i) => i === perto || i === fora);
      const vida = j.hp;
      Object.assign(j.corpo, { x: perto.x, y: perto.y + 10 });
      rodar(j, ONDA.travado - 6);
      expect(j.inimigos).toContain(perto);
      expect(perto.y).toBeCloseTo(topo, 5);
      expect(j.hp).toBe(vida);
      rodar(j, 6);
      expect(j.inimigos).not.toContain(perto);
      expect(j.inimigos).toContain(fora);
    });

    it('o chefe não se fere com a onda', () => {
      const j = new Partida();
      bater(j);
      const o = j.ondas[0]!;
      const chefe = { tipo: 'transformador', x: (o.col + 0.5) * T, y: o.lin * T, lado: 1, hp: 12, estado: 'aberto', t: 0, dor: 0,
        de: { x: 0, y: 0 }, para: { x: 0, y: 0 }, saltos: 0 } as const;
      j.chefe = { ...chefe, de: { x: 0, y: 0 }, para: { x: 0, y: 0 } };
      rodar(j, 90);
      expect(j.chefe.hp).toBe(12);
    });

    it('depois de usada, a onda só volta quando a barra recarrega (7 s)', () => {
      const j = new Partida();
      expect(j.cargaOnda).toBe(ONDA.recarga);
      bater(j);
      expect(j.ondas).toHaveLength(1);
      expect(j.cargaOnda).toBeLessThanOrEqual(1); // zerou na batida (o passo já conta 1)
      rodar(j, 120);
      expect(j.ondas).toHaveLength(0);
      bater(j);
      expect(j.ondas).toHaveLength(0); // ainda recarregando: vira o mergulho comum
      rodar(j, ONDA.recarga);
      expect(j.cargaOnda).toBe(ONDA.recarga);
      bater(j);
      expect(j.ondas).toHaveLength(1);
    });

    it('depois da batida com onda, ela fica travada na pose do impacto por 0,3 s', () => {
      const j = new Partida();
      j.inimigos = []; // sem ninguém por perto para machucar (o dano tira a pose)
      bater(j);
      const x = j.corpo.x;
      for (let n = 1; n < ONDA.subida - 1; n++) { // a batida já foi o 1º dos 18 passos
        j.passo({ ...PARADO, dir: true, pulo: true, puloApertado: true });
        expect(j.mergulho).toBe('impacto');
        expect(j.corpo.x).toBe(x);
      }
      j.passo(PARADO);
      expect(j.mergulho).toBeNull();
    });

    it('mergulho só com baixo (sem golpe) continua sem onda', () => {
      const j = new Partida();
      bater(j, false);
      expect(j.ondas).toHaveLength(0);
    });
  });

  it('segurar baixo no chão não inicia um ataque', () => {
    const j = new Partida();
    rodar(j, 12, { ...PARADO, baixo: true });
    expect(j.mergulho).toBeNull();
    expect(j.golpe).toBe(-1);
  });

  it('morrer volta para a repetidora com a vida cheia', () => {
    const j = new Partida('F1-3');
    const s = marcas(j.sala, 'S')[0]!;
    j.corpo.x = (s.col + 0.5) * T;
    rodar(j, 2);
    j.entrar('F1-4', 3 * T, 13 * T, 1);
    j.hp = 1;
    const d = j.inimigos.find((i) => i.tipo === 'faisca')!;
    j.corpo.x = d.x;
    j.corpo.y = d.y;
    rodar(j, 1);
    expect(j.morta).toBeGreaterThan(0);
    rodar(j, 130);
    expect(j.sala.id).toBe('F1-3');
    expect(j.hp).toBe(j.hpMax);
  });

  it('o chefe só se fere quando está caído, e a porta abre quando ele cai', () => {
    const j = new Partida('F1-5');
    const b = j.chefe!;
    j.corpo.x = b.x - 30;
    j.passo({ ...PARADO, golpeApertado: true });
    rodar(j, 20);
    expect(b.hp).toBe(CHEFE_HP.transformador);
    expect(j.portasFechadas()).toBe(true);
    for (let i = 0; i < 20000 && b.estado !== 'morto'; i++) {
      j.invencivel = 99;
      if (b.estado === 'aberto') {
        j.corpo.x = b.x - 30;
        j.corpo.lado = 1;
      }
      j.passo({ ...PARADO, golpeApertado: b.estado === 'aberto' });
    }
    expect(b.estado).toBe('morto');
    expect(j.portasFechadas()).toBe(false);
    // atravessa a porta da direita: começa a fase 2
    j.corpo.x = 24 * T;
    j.corpo.y = 11 * T;
    for (let i = 0; i < 600 && j.sala.id === 'F1-5'; i++) {
      j.invencivel = 99;
      j.passo({ ...PARADO, dir: true });
    }
    expect(j.sala.id).toBe('F2-1');
    expect(j.fim).toBe(false);
    expect(j.pontos).toBeGreaterThanOrEqual(2000);
  });

  it('três ataques fora da hora no chefe 1 avisam para esperar ele cair', () => {
    const j = new Partida('F1-5');
    const b = j.chefe!;
    const avisos = () => j.eventos.filter((e) => e.tipo === 'chefe-protegido').length;
    let total = 0;
    const golpear = () => {
      j.invencivel = 99;
      b.estado = 'parado';
      b.t = 0;
      j.corpo.x = b.x - 30;
      j.corpo.lado = 1;
      j.passo({ ...PARADO, golpeApertado: true });
      total += avisos();
      for (let i = 0; i < 30; i++) {
        b.t = 0;
        j.passo(PARADO);
        total += avisos();
      }
    };
    golpear();
    golpear();
    expect(total).toBe(0);
    golpear();
    expect(total).toBe(1);
    expect(b.hp).toBe(CHEFE_HP.transformador);
    // conta de novo do zero: mais três para o próximo aviso
    golpear();
    golpear();
    expect(total).toBe(1);
  });

  it('o transformador só machuca quando cai em cima da heroína', () => {
    const j = new Partida('F1-5');
    const b = j.chefe!;
    // encostada no robô parado: nada acontece
    j.corpo.x = b.x;
    j.passo(PARADO);
    expect(j.hp).toBe(j.hpMax);
    // parada no lugar, ele mira nela e cai em cima
    for (let i = 0; i < 200 && b.estado !== 'aberto'; i++) {
      expect(j.hp).toBe(j.hpMax);
      j.passo(PARADO);
    }
    expect(b.estado).toBe('aberto');
    expect(j.hp).toBe(j.hpMax - 1);
  });

  it('quem sai de debaixo antes da queda não se machuca com o corpo', () => {
    const j = new Partida('F1-5');
    const b = j.chefe!;
    for (let i = 0; i < 200 && b.estado !== 'salto'; i++) j.passo(PARADO);
    j.corpo.x = b.para.x < 15 * T ? 26 * T : 4 * T;
    for (let i = 0; i < 100 && b.estado !== 'aberto'; i++) j.passo(PARADO);
    expect(j.hp).toBe(j.hpMax);
  });

  it.each(['F2-1', 'F2-3', 'F2-5'])('%s: os ratos continuam no piso deles', (id) => {
    const j = new Partida(id);
    const antes = j.inimigos.filter((i) => i.tipo === 'rato').map((i) => i.y);
    for (let p = 0; p < 1800; p++) {
      j.invencivel = 99;
      j.passo(PARADO);
      j.inimigos.filter((i) => i.tipo === 'rato').forEach((r, n) => {
        expect(r.y).toBeLessThanOrEqual(antes[n]! + 0.01);
        expect(r.y).toBeGreaterThan(antes[n]! - 24);
      });
    }
  });

  it('F3-6: os tiros do Firewall atravessam a arena até bater na parede', () => {
    const j = new Partida('F3-6');
    let maisLonge = 0;
    for (let p = 0; p < 3000; p++) {
      j.invencivel = 99;
      j.passo(PARADO);
      for (const f of j.faiscas) maisLonge = Math.max(maisLonge, f.x);
    }
    // a heroína fica no chão: o tiro só para no pilar da direita (coluna 26), não no meio da sala
    expect(maisLonge).toBeGreaterThan(26 * T - 6);
  });

  it.each([['F1-5', 'transformador'], ['F2-6', 'matriarca']] as const)('%s: os golpes do chefe somem a duas larguras dele', (id, tipo) => {
    const j = new Partida(id);
    const ate = ALCANCE_FAISCA[tipo];
    let longe = 0;
    for (let p = 0; p < 3000; p++) {
      j.invencivel = 99;
      j.passo(PARADO);
      for (const f of j.faiscas) {
        const d = Math.abs(f.x - f.limite.origem);
        expect(d).toBeLessThanOrEqual(ate);
        longe = Math.max(longe, d);
      }
    }
    // chegam até o limite (a não ser que a parede venha antes)
    expect(longe).toBeGreaterThan(ate - 3);
  });

  it('a seta para cima pula longe da escada e, perto dela, sobe sem pular', () => {
    const s = sala('F1-2'); // escada na coluna 13, do chão (linha 11) até a linha 5
    const cima = (i: number): Entrada => ({ ...SEM_ENTRADA, cima: true, pulo: true, puloApertado: i === 0, cimaPula: true });
    // longe da escada: pulo normal
    const longe = novoCorpo(5.5 * T, 11 * T);
    longe.noChao = true;
    expect(passoCorpo(s, longe, cima(0)).pulou).toBe(true);
    expect(longe.vy).toBeLessThan(0);
    // no pé da escada: agarra e sobe, sem nunca pular
    const c = novoCorpo(13.5 * T, 11 * T);
    c.noChao = true;
    let pulou = false;
    for (let i = 0; i < 40; i++) pulou ||= passoCorpo(s, c, cima(i)).pulou;
    expect(pulou).toBe(false);
    expect(c.naEscada).toBe(true);
    expect(c.y).toBeLessThan(9 * T);
    // segurando a seta até o topo: sai em pé lá em cima
    for (let i = 0; i < 200 && c.naEscada; i++) pulou ||= passoCorpo(s, c, cima(1)).pulou;
    expect(pulou).toBe(false);
    expect(c.noChao).toBe(true);
    expect(c.y).toBeLessThanOrEqual(6 * T);
  });

  it('a alavanca abre o atalho entre a Estação e a Caixa de Emenda', () => {
    const j = new Partida('F2-4');
    expect(j.sala.tiles[11]![18]).toBe('A');
    const l = marcas(j.sala, 'L')[0]!;
    j.corpo.x = (l.col + 0.5) * T;
    j.passo(PARADO);
    expect(j.atalhos.has('F2')).toBe(true);
    expect(j.atalhos.has('F3')).toBe(false);
    expect(j.sala.tiles[11]![18]).toBe('H');
    // desce pela escada e chega pendurada na outra sala; sobe de volta
    j.corpo.x = 18.5 * T;
    for (let i = 0; i < 60 && j.sala.id === 'F2-4'; i++) j.passo({ ...PARADO, baixo: true });
    expect(j.sala.id).toBe('F2-2');
    expect(j.corpo.naEscada).toBe(true);
    for (let i = 0; i < 60 && j.sala.id === 'F2-2'; i++) j.passo({ ...PARADO, cima: true });
    expect(j.sala.id).toBe('F2-4');
  });

  it('a Matriarca só aparece depois do aviso, cai e leva à fase 3', () => {
    const j = new Partida('F2-6');
    const b = j.chefe!;
    for (let i = 0; i < 30000 && b.estado !== 'morto'; i++) {
      j.invencivel = 99;
      const aberta = b.estado === 'aberto';
      if (aberta) {
        j.corpo.x = b.x - 32;
        j.corpo.y = 11 * T;
        j.corpo.lado = 1;
      }
      j.passo({ ...PARADO, golpeApertado: aberta });
    }
    expect(b.estado).toBe('morto');
    j.corpo.x = 27 * T;
    j.corpo.y = 11 * T;
    for (let i = 0; i < 600 && j.sala.id === 'F2-6'; i++) {
      j.invencivel = 99;
      j.passo({ ...PARADO, dir: true });
    }
    expect(j.sala.id).toBe('F3-1');
    expect(j.fim).toBe(false);
  });

  it('o Pacote se divide em dois menores', () => {
    const j = new Partida('F3-3');
    const p = j.inimigos[0]!;
    j.corpo.x = p.x - 30;
    j.corpo.y = p.y;
    j.corpo.lado = 1;
    j.passo({ ...PARADO, golpeApertado: true });
    for (let i = 0; i < 12; i++) j.passo(PARADO);
    expect(j.inimigos.map((i) => i.tipo)).toEqual(['pacotinho', 'pacotinho']);
  });

  it('o ventilador não aparece nem vira inimigo, mas o vento dele empurra para a esquerda', () => {
    const j = new Partida('F3-5');
    expect(j.inimigos.map((i) => i.tipo)).not.toContain('cooler');
    const v = ventos(j.sala)[0]!;
    j.corpo.x = v.x1 - 24;
    j.corpo.y = v.y1 - 28;
    j.corpo.lado = 1;
    j.invencivel = 99;
    const x = j.corpo.x;
    for (let i = 0; i < 20; i++) j.passo(PARADO);
    expect(j.corpo.x).toBeLessThan(x);
  });

  it('o Firewall avança, recua a cada 3 golpes no núcleo, entrega o Repique e leva à fase 4', () => {
    const j = new Partida('F3-6');
    const b = j.chefe!;
    for (let i = 0; i < 960; i++) {
      j.invencivel = 99;
      j.passo(PARADO);
    }
    expect(b.x).toBeGreaterThan(MURO.inicio + 3 * T);
    let recuou = 0;
    for (let i = 0; i < 4000 && b.estado !== 'morto'; i++) {
      j.invencivel = 99;
      // em cima do pilar, ao lado do núcleo
      Object.assign(j.corpo, { x: NUCLEO.x - 26, y: NUCLEO.y, vy: 0, noChao: true, lado: 1 });
      const antes = b.x;
      j.passo({ ...PARADO, golpeApertado: true });
      if (b.x < antes - T) recuou++;
    }
    expect(b.estado).toBe('morto');
    // o primeiro recuo acontece com o muro já avançado; os outros param no começo da sala
    expect(recuou).toBeGreaterThanOrEqual(1);
    expect(j.temRepique).toBe(true);
    // a porta do alto leva à fase 4
    for (let i = 0; i < 900 && j.sala.id === 'F3-6'; i++) {
      j.invencivel = 99;
      Object.assign(j.corpo, j.corpo.x < 27 * T ? { x: 27 * T, y: NUCLEO.y } : {});
      j.passo({ ...PARADO, dir: true });
    }
    expect(j.sala.id).toBe('F4-1');
    expect(j.fim).toBe(false);
  });

  describe('pulso: disparo reto, mira e energia', () => {
    /** Sala F2-5 (um rato e uma bobina), heroína no chão, com o pulso. */
    function comDoisAlvos() {
      const j = new Partida('F2-5');
      j.temPulso = true;
      j.energia = 3;
      j.invencivel = 9999;
      return j;
    }

    it('cada inimigo pequeno derrubado dá 1 de energia, até 10, mesmo antes de ter o pulso', () => {
      const j = new Partida('F2-5');
      expect(ENERGIA_MAX).toBe(10);
      const antes = j.inimigos.length;
      for (const i of [...j.inimigos]) {
        i.hp = 1;
        j.corpo.x = i.x - 20;
        j.corpo.y = i.y;
        j.corpo.lado = 1;
        j.invencivel = 99;
        j.passo({ ...PARADO, golpeApertado: true });
        for (let k = 0; k < 30; k++) j.passo(PARADO);
      }
      expect(j.inimigos.length).toBeLessThan(antes);
      expect(j.energia).toBe(antes - j.inimigos.length);
      j.energia = ENERGIA_MAX;
      const i = j.inimigos[0];
      if (i) {
        i.hp = 1;
        j.corpo.x = i.x - 20;
        j.corpo.y = i.y;
        j.passo({ ...PARADO, golpeApertado: true });
        for (let k = 0; k < 30; k++) j.passo(PARADO);
        expect(j.energia).toBe(ENERGIA_MAX);
      }
    });

    it('cada núcleo de vida soma 3 quadradinhos à vida máxima e enche a vida (8 -> 11 -> 14)', () => {
      const pegar = (j: Partida) => {
        const n = j.itens.find((it) => it.tipo === 'nucleo')!;
        j.hp = 3;
        j.corpo.x = n.x;
        j.corpo.y = n.y;
        j.passo(PARADO);
      };
      const j = new Partida('F1-S');
      expect(j.hpMax).toBe(8);
      pegar(j);
      expect(j.hpMax).toBe(11);
      expect(j.hp).toBe(11);
      j.entrar('F2-3', 3 * T, 10 * T, 1);
      pegar(j);
      expect(j.hpMax).toBe(14);
      expect(j.hp).toBe(14);
    });

    it('a lâmpada de energia enche a energia', () => {
      const j = new Partida('F1-1');
      j.energia = 1;
      const it0 = j.itens.find((it) => it.tipo === 'lampada')!;
      j.corpo.x = it0.x;
      j.corpo.y = it0.y;
      j.passo(PARADO);
      expect(j.energia).toBe(ENERGIA_MAX);
    });

    it('o fragmento do Arquivo Morto dobra a energia total, dá 2 por inimigo e a lâmpada enche até 20', () => {
      const j = new Partida('F3-S');
      const frag = j.itens.find((it) => it.tipo === 'fragmento')!;
      j.energia = 3;
      j.corpo.x = frag.x;
      j.corpo.y = frag.y;
      j.passo(PARADO);
      expect(j.temFragmento).toBe(true);
      expect(j.energiaMax).toBe(2 * ENERGIA_MAX);
      expect(j.energia).toBe(2 * ENERGIA_MAX);

      // inimigo pequeno derrubado: +2
      const k = new Partida('F2-5');
      k.temFragmento = true;
      k.energiaMax = 2 * ENERGIA_MAX;
      k.energia = 0;
      const i = k.inimigos[0]!;
      i.hp = 1;
      k.corpo.x = i.x - 20;
      k.corpo.y = i.y;
      k.corpo.lado = 1;
      k.invencivel = 99;
      const antes = k.inimigos.length;
      k.passo({ ...PARADO, golpeApertado: true });
      for (let n = 0; n < 30; n++) k.passo(PARADO);
      expect(k.inimigos.length).toBe(antes - 1);
      expect(k.energia).toBe(2);

      // a lâmpada enche a barra dobrada inteira
      const l = new Partida('F1-1');
      l.energiaMax = 2 * ENERGIA_MAX;
      l.energia = 1;
      const lamp = l.itens.find((it) => it.tipo === 'lampada')!;
      l.corpo.x = lamp.x;
      l.corpo.y = lamp.y;
      l.passo(PARADO);
      expect(l.energia).toBe(2 * ENERGIA_MAX);
    });

    it('com chefe na sala, a mira começa no chefe e depois passa pelos inimigos pequenos', () => {
      const j = new Partida('F1-5'); // sala do Transformador
      j.temPulso = true;
      j.energia = 3;
      j.invencivel = 9999;
      expect(j.chefe).not.toBeNull();
      // um inimigo pequeno colado na heroína, bem mais perto que o chefe
      const pequeno = new Partida('F2-5').inimigos[0]!;
      Object.assign(pequeno, { x: j.corpo.x + 24, y: j.corpo.y, x0: j.corpo.x + 24, y0: j.corpo.y });
      j.inimigos = [pequeno];
      const lista = j.alvos();
      expect(lista.map((a) => a.id)).toEqual([CHEFE, pequeno.id]);
      j.passo({ ...PARADO, miraSegurada: true });
      expect(j.alvoAtual()!.id).toBe(CHEFE);
      j.passo({ ...PARADO, miraSegurada: true, trocaApertada: true });
      expect(j.alvoAtual()!.id).toBe(pequeno.id);
      j.passo({ ...PARADO, miraSegurada: true, trocaApertada: true });
      expect(j.alvoAtual()!.id).toBe(CHEFE);
    });

    it('sem ninguém na sala, o disparo vai reto para a frente, sem cair', () => {
      const j = comDoisAlvos();
      j.inimigos = [];
      j.passo({ ...PARADO, pulsoApertado: true });
      expect(j.energia).toBe(2);
      const p = j.pulsos[0]!;
      expect(p.vy).toBe(0);
      expect(Math.abs(p.vx)).toBe(PULSO_VEL);
      const y = p.y;
      j.passo(PARADO);
      expect(j.pulsos[0]?.y).toBe(y);
    });

    it('segurar a mira para a heroína; a seta para cima troca o alvo; soltar dispara nele', () => {
      const j = comDoisAlvos();
      const x = j.corpo.x;
      j.passo({ ...PARADO, miraSegurada: true, dir: true });
      expect(j.mirando).toBe(true);
      expect(j.corpo.x).toBe(x);
      const lista = j.alvos();
      expect(lista.length).toBe(2);
      expect(j.alvoAtual()!.id).toBe(lista[0]!.id); // começa no mais perto
      j.passo({ ...PARADO, miraSegurada: true, trocaApertada: true, cima: true });
      const escolhido = j.alvoAtual()!;
      expect(escolhido.id).toBe(lista[1]!.id);
      j.passo({ ...PARADO, miraSegurada: true, trocaApertada: true, cima: true });
      expect(j.alvoAtual()!.id).toBe(lista[0]!.id); // volta ao primeiro
      j.passo({ ...PARADO, miraSegurada: true, trocaApertada: true, cima: true });
      const alvo = j.alvoAtual()!;
      j.passo(PARADO); // soltou
      expect(j.mirando).toBe(false);
      expect(j.energia).toBe(2);
      const p = j.pulsos[0]!;
      // a direção do disparo aponta para o alvo escolhido
      const boca = { x: p.x, y: p.y };
      const ang = Math.atan2(p.vy, p.vx);
      const angAlvo = Math.atan2(alvo.y - boca.y, alvo.x - boca.x);
      expect(Math.abs(ang - angAlvo)).toBeLessThan(0.15);
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(PULSO_VEL, 3);
    });

    it('o disparo mirado acerta o inimigo escolhido', () => {
      const j = comDoisAlvos();
      const lista = j.alvos();
      const longe = lista[lista.length - 1]!;
      j.passo({ ...PARADO, miraSegurada: true });
      while (j.alvoAtual()!.id !== longe.id) j.passo({ ...PARADO, miraSegurada: true, trocaApertada: true });
      const hpAntes = j.inimigos.find((i) => i.id === longe.id)!.hp;
      j.passo(PARADO);
      for (let k = 0; k < 120 && j.pulsos.length; k++) {
        j.invencivel = 99;
        j.passo(PARADO);
      }
      const alvo = j.inimigos.find((i) => i.id === longe.id);
      expect(!alvo || alvo.hp < hpAntes).toBe(true);
    });

    it('sem energia, soltar a mira não dispara', () => {
      const j = comDoisAlvos();
      j.energia = 0;
      j.passo({ ...PARADO, miraSegurada: true });
      j.passo(PARADO);
      expect(j.pulsos.length).toBe(0);
    });
  });

  describe('pisão nos inimigos pequenos', () => {
    it('caindo em cima do rato, ele leva dano, ela quica e não se machuca', () => {
      const j = new Partida('F2-3');
      const r = j.inimigos.find((i) => i.tipo === 'rato')!;
      const hp = r.hp;
      j.corpo.x = r.x;
      j.corpo.y = r.y - 40;
      j.corpo.noChao = false;
      j.corpo.vy = 120;
      let quicou = false;
      for (let k = 0; k < 40 && !quicou; k++) {
        r.x = j.corpo.x; // o rato fica embaixo dela
        quicou = j.passo(PARADO).some((e) => e.tipo === 'pisao');
      }
      expect(quicou).toBe(true);
      expect(r.hp).toBe(hp - 1);
      expect(j.corpo.vy).toBeLessThan(0);
      expect(j.hp).toBe(j.hpMax);
    });

    it('encostar de lado continua machucando', () => {
      const j = new Partida('F2-3');
      const r = j.inimigos.find((i) => i.tipo === 'rato')!;
      j.corpo.x = r.x - 10;
      j.corpo.y = r.y;
      j.passo(PARADO);
      expect(j.hp).toBe(j.hpMax - 1);
    });
  });
});

describe('cabo-gancho: embalo, balanço e salto', () => {
  const s = sala('F2-3');
  /** pula à esquerda da âncora da esquerda e agarra */
  function pendurar() {
    const c = novoCorpo(7 * T, 9 * T);
    c.noChao = true;
    c.lado = 1;
    for (let i = 0; i < 60 && !c.cabo; i++) passoCorpo(s, c, { ...SEM_ENTRADA, pulo: true, puloApertado: i === 0 || i === 18, dir: true }, { gancho: true });
    expect(c.cabo).not.toBeNull();
    return c;
  }
  const segurar = (c: Corpo, n: number, setas = false) => {
    let max = 0;
    for (let i = 0; i < n; i++) {
      const dir = c.cabo!.w >= 0;
      passoCorpo(s, c, { ...SEM_ENTRADA, pulo: true, dir: setas && dir, esq: setas && !dir }, { gancho: true });
      max = Math.max(max, Math.abs(c.cabo!.ang));
    }
    return max;
  };

  it('o primeiro embalo leva ao outro lado; sem as setas ela volta para baixo do gancho', () => {
    const c = pendurar();
    const ang0 = c.cabo!.ang;
    let outroLado = 0;
    for (let i = 0; i < 60; i++) {
      passoCorpo(s, c, { ...SEM_ENTRADA, pulo: true }, { gancho: true });
      outroLado = Math.max(outroLado, -Math.sign(ang0) * c.cabo!.ang);
    }
    expect(outroLado).toBeGreaterThan(0.9);
    expect(segurar(c, 60)).toBeLessThan(1); // já perdendo força
    segurar(c, 120);
    expect(Math.abs(c.cabo!.ang)).toBeLessThan(0.1);
    expect(Math.abs(c.cabo!.w)).toBeLessThan(0.3);
  });

  it('balançando com as setas a força cresce até o máximo', () => {
    const c = pendurar();
    segurar(c, 240); // parada embaixo
    expect(segurar(c, 60, true)).toBeLessThan(0.8);
    expect(segurar(c, 180, true)).toBeGreaterThan(1.2);
  });

  it('soltar com força acumulada salta muito mais longe que soltar parada', () => {
    const salto = (setas: boolean) => {
      const c = pendurar();
      segurar(c, 240);
      if (setas) {
        segurar(c, 240, true);
        // solta descendo para a direita, perto do fundo do balanço
        while (!(c.cabo!.w > 0 && c.cabo!.ang < 0 && c.cabo!.ang > -0.3)) segurar(c, 1, true);
      }
      const x0 = c.x;
      passoCorpo(s, c, { ...SEM_ENTRADA, dir: setas }, { gancho: true });
      expect(c.cabo).toBeNull();
      for (let i = 0; i < 120 && !c.noChao; i++) passoCorpo(s, c, { ...SEM_ENTRADA, dir: setas }, { gancho: true });
      return Math.abs(c.x - x0);
    };
    const parada = salto(false);
    const forte = salto(true);
    expect(parada).toBeLessThan(40);
    expect(forte).toBeGreaterThan(150);
  });
});

describe('fase 4', () => {
  it('as portas dos segredos das fases 1 e 3 abrem com o Impulso', () => {
    for (const [id, segredo] of [['F1-3', 'F1-S'], ['F3-4', 'F3-S']] as const) {
      const s = sala(id);
      const p = portas(id).find((d) => d.destino === segredo)!;
      expect(alcanca(id, entradas(id)[0]!, (c) => naPorta(s, c, p), { impulso: true }), segredo).toBe(true);
    }
  }, 120000);

  it('na Plataforma de Manutenção, sem o Impulso não se passa da parede rachada', () => {
    const s = sala('F4-2');
    const p = portas('F4-2').find((d) => d.destino === 'F4-3')!;
    const e = chegada(s, [11, 27]);
    expect(alcanca('F4-2', e, (c) => naPorta(s, c, p), { impulso: false })).toBe(false);
  }, 120000);

  it('o Impulso avança 4 tiles reto, uma vez por pulo', () => {
    const s = sala('F4-4');
    const c = novoCorpo(5 * T, 11 * T);
    c.noChao = true;
    passoCorpo(s, c, { ...SEM_ENTRADA, pulo: true, puloApertado: true }, { gancho: false, impulso: true });
    for (let i = 0; i < 8; i++) passoCorpo(s, c, { ...SEM_ENTRADA, pulo: true }, { gancho: false, impulso: true });
    const x0 = c.x;
    const y0 = c.y;
    passoCorpo(s, c, { ...SEM_ENTRADA, impulso: true }, { gancho: false, impulso: true });
    for (let i = 1; i < DASH_PASSOS; i++) passoCorpo(s, c, SEM_ENTRADA, { gancho: false, impulso: true });
    expect(c.x - x0).toBeCloseTo(64, 0);
    expect(c.y).toBe(y0);
    // segundo Impulso no mesmo pulo não sai
    const x1 = c.x;
    passoCorpo(s, c, { ...SEM_ENTRADA, impulso: true }, { gancho: false, impulso: true });
    expect(c.dash).toBe(0);
    expect(Math.abs(c.x - x1)).toBeLessThan(3);
  });

  it('sem o Impulso, empurrar a parede rachada avisa o que falta (uma vez a cada 3 s)', () => {
    // fase 1: em pé na plataforma, empurrando a parede rachada da porta do segredo
    const j = new Partida('F1-3');
    j.corpo.x = 26.5 * T;
    j.corpo.y = 7 * T;
    const avisos = () => j.passo({ ...PARADO, dir: true }).filter((e) => e.tipo === 'parede-trancada').length;
    let n = 0;
    for (let i = 0; i < 120; i++) n += avisos();
    expect(n).toBe(1);
    expect(j.sala.tiles[6]![28]).toBe('X');
    for (let i = 0; i < 150; i++) n += avisos();
    expect(n).toBe(2);
  });

  it('sem o Impulso, o golpe na parede rachada também avisa; com o Impulso, não', () => {
    const golpear = (impulso: boolean) => {
      const j = new Partida('F4-2');
      j.temImpulso = impulso;
      j.corpo.x = 18 * T;
      j.corpo.y = 7 * T;
      j.corpo.lado = -1;
      let aviso = j.passo({ ...PARADO, golpeApertado: true }).some((e) => e.tipo === 'parede-trancada');
      for (let i = 0; i < 20; i++) aviso = j.passo(PARADO).some((e) => e.tipo === 'parede-trancada') || aviso;
      return aviso;
    };
    expect(golpear(false)).toBe(true);
    expect(golpear(true)).toBe(false);
  });

  it('o Impulso quebra a parede rachada de vez', () => {
    const j = new Partida('F4-2');
    j.temImpulso = true;
    j.corpo.x = 17.5 * T;
    j.corpo.y = 7 * T;
    j.corpo.lado = -1;
    let rachou = false;
    j.passo({ ...PARADO, impulsoApertado: true });
    for (let i = 0; i < 20; i++) rachou = j.passo(PARADO).some((e) => e.tipo === 'rachou') || rachou;
    expect(rachou).toBe(true);
    expect(j.sala.tiles[6]![15]).toBe(' ');
    expect(j.corpo.x).toBeLessThan(15 * T);
    // continua quebrada ao voltar para a sala
    j.entrar('F4-2', 20 * T, 7 * T, 1);
    expect(j.sala.tiles[6]![15]).toBe(' ');
  });

  it('o vento sopra em rajadas, com 1 s de aviso das bandeirolas', () => {
    // depois dos 2 s (120 passos) de calmaria da entrada: calmaria 3 s, rajada para a esquerda 2 s
    const s = sala('F4-1');
    expect(ventoAgora(s, 0)).toMatchObject({ lado: 0, aviso: 0 });
    expect(ventoAgora(s, 120 + 130)).toMatchObject({ lado: 0, aviso: -1 });
    expect(ventoAgora(s, 120 + 200)).toMatchObject({ lado: -1 });
    expect(ventoAgora(s, 120 + 300)).toMatchObject({ lado: 0 });
    const j = new Partida('F4-1');
    j.inimigos = [];
    j.corpo.x = 15 * T;
    for (let i = 0; i < 120 + 180; i++) j.passo(PARADO);
    const x = j.corpo.x;
    for (let i = 0; i < 60; i++) j.passo(PARADO);
    expect(j.corpo.x).toBeLessThan(x - 20);
  });

  it('nas Antenas Setoriais não venta nos primeiros 2 s, e as bandeirolas avisam a primeira rajada', () => {
    const s = sala('F4-5'); // a sala começa com rajada para a esquerda, na direção da porta de entrada
    expect(ventoAgora(s, 0)).toMatchObject({ lado: 0, aviso: 0 });
    expect(ventoAgora(s, 59)).toMatchObject({ lado: 0, aviso: 0 });
    expect(ventoAgora(s, 60)).toMatchObject({ lado: 0, aviso: -1 });
    expect(ventoAgora(s, 119)).toMatchObject({ lado: 0, aviso: -1 });
    expect(ventoAgora(s, 120)).toMatchObject({ lado: -1 });
  });

  it('a porta de entrada das Antenas Setoriais fica uma porta acima da plataforma onde a heroína cai', () => {
    const s = sala('F4-5');
    expect(s.tiles[6]![0]).toBe('D');
    expect(s.tiles[7]![0]).toBe('#');
    expect(s.tiles[8]![0]).toBe('#');
    const j = new Partida('F4-4');
    j.inimigos = [];
    const p = portas('F4-4').find((q) => q.destino === 'F4-5')!;
    j.corpo.x = (p.col + 2.5) * T;
    j.corpo.y = (p.lin + 1) * T;
    j.corpo.noChao = true;
    for (let i = 0; i < 120 && j.sala.id !== 'F4-5'; i++) j.passo({ ...PARADO, esq: true });
    expect(j.sala.id).toBe('F4-5');
    expect(j.corpo.y).toBeLessThanOrEqual(7 * T);
    for (let i = 0; i < 60; i++) j.passo(PARADO);
    // caiu na plataforma da esquerda (topo na linha 9)
    expect(j.corpo.noChao).toBe(true);
    expect(j.corpo.y).toBe(9 * T);
  });

  it('o vento não joga a heroína de volta pela porta por onde ela entrou', () => {
    const j = new Partida('F4-4');
    j.inimigos = [];
    const p = portas('F4-4').find((q) => q.destino === 'F4-5')!;
    j.corpo.x = (p.col + 2.5) * T;
    j.corpo.y = (p.lin + 1) * T;
    j.corpo.noChao = true;
    for (let i = 0; i < 120 && j.sala.id !== 'F4-5'; i++) j.passo({ ...PARADO, esq: true });
    expect(j.sala.id).toBe('F4-5');
    // a sala começa com 3 s de rajada para a esquerda, na direção da porta de entrada
    for (let i = 0; i < 300; i++) {
      j.invencivel = 99;
      j.passo(PARADO);
    }
    expect(j.sala.id).toBe('F4-5');
  });

  it('cair no abismo tira 2 de vida e volta para a entrada da sala', () => {
    const j = new Partida('F4-5');
    j.inimigos = [];
    const entrada = { x: j.corpo.x, y: j.corpo.y };
    j.corpo.x = 12 * T;
    j.corpo.y = 6 * T;
    j.corpo.noChao = false;
    let caiu = false;
    for (let i = 0; i < 90 && !caiu; i++) caiu = j.passo(PARADO).some((e) => e.tipo === 'abismo');
    expect(caiu).toBe(true);
    expect(j.hp).toBe(j.hpMax - 2);
    expect(j.corpo.x).toBe(entrada.x);
    expect(j.corpo.y).toBe(entrada.y);
  });

  it('a porta do chefe só abre com as 3 antenas realinhadas', () => {
    const j = new Partida('F4-5');
    j.inimigos = [];
    // anda até a porta da direita
    const porta = (): boolean => {
      j.corpo.x = 26.5 * T;
      j.corpo.y = 9 * T;
      j.corpo.noChao = true;
      for (let i = 0; i < 150; i++) {
        j.invencivel = 99;
        j.passo({ ...PARADO, dir: true });
        if (j.sala.id === 'F4-6') return true;
      }
      j.corpo.x = 24 * T;
      j.passo(PARADO);
      return false;
    };
    expect(porta()).toBe(false);
    expect(j.antenas.size).toBe(1); // a antena do lado da porta conta ao passar
    for (const k of marcas(j.sala, 'K')) {
      j.corpo.x = (k.col + 0.5) * T;
      j.corpo.y = (k.lin + 1) * T;
      j.passo(PARADO);
    }
    expect(j.antenas.size).toBe(2);
    j.antenas.add('F4-3:26:8');
    expect(j.antenas.size).toBe(ANTENAS);
    expect(porta()).toBe(true);
  });

  it('a Gaivota grita e mergulha em quem está embaixo', () => {
    const j = new Partida('F4-1');
    const g = j.inimigos.find((i) => i.tipo === 'gaivota')!;
    j.corpo.x = g.x + 60;
    let gritou = false;
    let mergulhou = false;
    for (let i = 0; i < 200; i++) {
      j.invencivel = 99;
      j.corpo.x = g.x0 + 60;
      gritou = j.passo(PARADO).some((e) => e.tipo === 'grito') || gritou;
      mergulhou = mergulhou || g.fase === 'mergulho';
    }
    expect(gritou).toBe(true);
    expect(mergulhou).toBe(true);
    expect(g.hp).toBe(6); // a da Base da Treliça aguenta mais
  });

  it('o Para-raios marca a coluna e o raio machuca quem fica nela', () => {
    const j = new Partida('F4-3');
    const r = j.inimigos.find((i) => i.tipo === 'pararaios')!;
    j.inimigos = [r];
    j.corpo.x = r.x;
    j.corpo.y = 13 * T; // na plataforma de baixo, na mesma coluna
    j.corpo.noChao = true;
    let ferida = false;
    for (let i = 0; i < 260 && !ferida; i++) {
      j.corpo.x = r.x; // parada na coluna, contra o vento
      j.passo(PARADO);
      ferida = j.hp < j.hpMax;
      if (!ferida && j.raios.length) expect(j.raios[0]!.x).toBe(r.x);
    }
    expect(ferida).toBe(true);
    expect(j.hp).toBe(j.hpMax - 2);
  });

  it('o Gavião-Trovão escolhe o vento, mergulha 3 vezes, pousa, cai e a escada leva à fase 5', () => {
    const j = new Partida('F4-6');
    const b = j.chefe!;
    expect(b.tipo).toBe('gaviao');
    let ventou = false;
    let pousou = 0;
    for (let i = 0; i < 40000 && b.estado !== 'morto'; i++) {
      j.invencivel = 99;
      ventou = ventou || j.ventoChefe !== 0;
      const aberto = b.estado === 'aberto';
      if (aberto) {
        if (b.t === 1) pousou++;
        // em pé na plataforma do meio, batendo
        j.corpo.x = b.x - 30;
        j.corpo.y = b.de.y;
        j.corpo.lado = 1;
      } else {
        j.corpo.x = 12 * T;
        j.corpo.y = 11 * T;
      }
      j.passo({ ...PARADO, golpeApertado: aberto });
    }
    expect(ventou).toBe(true);
    expect(pousou).toBeGreaterThan(1);
    expect(b.estado).toBe('morto');
    expect(j.ventoChefe).toBe(0);
    // sobe a escada da direita até a fase 5
    j.corpo.x = 27.5 * T;
    j.corpo.y = 11 * T;
    for (let i = 0; i < 600 && j.sala.id === 'F4-6'; i++) {
      j.invencivel = 99;
      j.passo({ ...PARADO, cima: true });
    }
    expect(j.sala.id).toBe('F5-1');
    expect(j.fim).toBe(false);
  });

  it('o mergulho do Gavião e os raios dele tiram 2 de vida', () => {
    const j = new Partida('F4-6');
    const b = j.chefe!;
    let maior = 0;
    for (let i = 0; i < 2000; i++) {
      const antes = j.hp;
      j.passo(PARADO);
      maior = Math.max(maior, antes - j.hp);
      if (j.hp <= 2) j.hp = j.hpMax;
    }
    expect(b.estado).not.toBe('morto');
    expect(maior).toBe(2);
    expect(GAVIAO.mergulhos).toBe(3);
    expect(RAIO.aviso).toBeGreaterThanOrEqual(45);
  });

  it('a Gaivota da Base da Treliça leva cerca de 1 em cada 3 disparos e aguenta 6', () => {
    const j = new Partida('F4-1');
    const g = j.inimigos.find((i) => i.tipo === 'gaivota')!;
    expect(g.hp).toBe(6);
    j.temPulso = true;
    let acertos = 0;
    let seguidos = 0;
    let maxSeguidos = 0;
    const tiros = 90;
    for (let k = 0; k < tiros; k++) {
      j.energia = 10;
      g.hp = 6;
      // ela patrulhando no alto; a heroína no chão, um pouco de lado (mira na diagonal)
      j.corpo.x = g.x + (k % 2 ? 70 : -70);
      j.corpo.y = 11 * T;
      j.corpo.noChao = true;
      j.passo({ ...PARADO, pulsoApertado: true });
      for (let n = 0; n < 120 && j.pulsos.length; n++) {
        j.invencivel = 99;
        g.t = 0; // não mergulha durante a medição
        j.passo(PARADO);
      }
      for (let n = 0; n < 30; n++) {
        g.t = 0;
        j.passo(PARADO);
      }
      if (g.hp < 6) {
        acertos++;
        seguidos = 0;
      } else maxSeguidos = Math.max(maxSeguidos, ++seguidos);
    }
    const taxa = acertos / tiros;
    expect(taxa).toBeGreaterThan(0.22);
    expect(taxa).toBeLessThan(0.45);
    expect(maxSeguidos).toBeLessThanOrEqual(5);
  });

  it('o cubo de ajuda da Portaria mostra os controles ao passar, e de novo só depois de sair de perto', () => {
    const j = new Partida('F1-1');
    j.inimigos = [];
    const contar = (n: number, dir: boolean, esq = false) => {
      let vezes = 0;
      for (let i = 0; i < n; i++) vezes += j.passo({ ...PARADO, dir, esq }).filter((e) => e.tipo === 'ajuda').length;
      return vezes;
    };
    expect(contar(40, true)).toBe(1);
    expect(contar(30, false)).toBe(0); // parada perto ou depois dele: não abre de novo
    expect(contar(60, false, true) + contar(60, true)).toBeGreaterThanOrEqual(1); // voltando e passando outra vez
  });
});

describe('fase 5', () => {
  it('cada cor segura só a plataforma dela', () => {
    const s = sala('F5-2');
    expect(naPolaridade(s, 'R').tiles[8]![21]).toBe('=');
    expect(naPolaridade(s, 'R').tiles[5]![15]).toBe(' ');
    expect(naPolaridade(s, 'U').tiles[8]![21]).toBe(' ');
    expect(naPolaridade(s, 'U').tiles[5]![15]).toBe('=');
  });

  it('na Sala de Polaridade, sem o Alternador não se chega à saída', () => {
    const s = sala('F5-2');
    const p = portas('F5-2').find((d) => d.destino === 'F5-3')!;
    // nem com pulo duplo e Impulso
    expect(alcanca('F5-2', chegada(s, [10, 29]), (c) => naPorta(s, c, p), { alternador: false })).toBe(false);
  }, 120000);

  it('pegar o Alternador libera a troca de cor (F), e a plataforma da outra cor some', () => {
    const j = new Partida('F5-2');
    const it0 = j.itens.find((it) => it.tipo === 'alternador')!;
    j.corpo.x = it0.x;
    j.corpo.y = it0.y;
    j.passo(PARADO);
    expect(j.temAlternador).toBe(true);
    expect(j.polaridade).toBe('R');
    expect(j.sala.tiles[8]![21]).toBe('=');
    expect(j.passo({ ...PARADO, alternarApertado: true }).some((e) => e.tipo === 'polaridade')).toBe(true);
    expect(j.polaridade).toBe('U');
    expect(j.sala.tiles[8]![21]).toBe(' ');
    expect(j.sala.tiles[5]![15]).toBe('=');
  });

  it('o Eco repete o caminho da heroína com 2 s de atraso', () => {
    const j = new Partida('F5-1');
    const eco = j.inimigos.find((i) => i.tipo === 'eco')!;
    j.inimigos = [eco];
    const caminho: { x: number; y: number }[] = [];
    j.corpo.x = 22 * T; // longe da porta e do bloco do meio
    for (let i = 0; i < 300; i++) {
      j.invencivel = 99;
      j.passo({ ...PARADO, esq: i < 60, dir: i >= 60 && i < 160, pulo: i >= 200 && i < 230, puloApertado: i === 200 });
      caminho.push({ x: j.corpo.x, y: j.corpo.y });
    }
    const antes = caminho[caminho.length - 1 - ECO.atraso]!;
    expect(Math.abs(eco.x - antes.x)).toBeLessThan(4);
    expect(Math.abs(eco.y - antes.y)).toBeLessThan(4);
  });

  it('o Polarizado só apanha quando ela está na cor dele', () => {
    const j = new Partida('F5-3');
    j.temAlternador = true;
    const azul = j.inimigos.find((i) => i.tipo === 'polarizado' && i.cor === 'U')!;
    expect(j.inimigos.filter((i) => i.tipo === 'polarizado').map((i) => i.cor).sort()).toEqual(['R', 'U']);
    j.inimigos = [azul];
    const bater = () => {
      j.invencivel = 99;
      j.corpo.x = azul.x - 24;
      j.corpo.y = azul.y + 4;
      j.corpo.lado = 1;
      azul.dor = 0;
      j.passo({ ...PARADO, golpeApertado: true });
      for (let k = 0; k < 30; k++) {
        j.invencivel = 99;
        j.corpo.x = azul.x - 24;
        j.corpo.y = azul.y + 4;
        j.passo(PARADO);
      }
    };
    const hp = azul.hp;
    bater(); // vermelha: não apanha
    expect(azul.hp).toBe(hp);
    j.passo({ ...PARADO, alternarApertado: true });
    expect(j.polaridade).toBe('U');
    bater(); // azul: apanha
    expect(azul.hp).toBe(hp - 1);
  });

  it('O Ruído passa pelas 3 etapas, troca a cor dela na última, ignora o pulso e cai: o jogo termina', () => {
    const j = new Partida('F5-6');
    j.temAlternador = true;
    j.temPulso = true;
    const b = j.chefe!;
    expect(b.tipo).toBe('ruido');
    const etapas = new Set<number>();
    let pausas = 0;
    let trocouCor = 0;
    let ventou = false;
    // o pulso não o machuca
    for (let i = 0; i < 2000 && b.estado !== 'aberto'; i++) {
      j.invencivel = 99;
      j.passo(PARADO);
    }
    j.energia = 5;
    j.corpo.x = b.x - 60;
    j.corpo.y = b.y + 10;
    j.passo({ ...PARADO, pulsoApertado: true });
    for (let i = 0; i < 40; i++) {
      j.invencivel = 99;
      j.passo(PARADO);
    }
    expect(b.hp).toBe(CHEFE_HP.ruido);
    for (let i = 0; i < 60000 && b.estado !== 'morto'; i++) {
      j.invencivel = 99;
      ventou = ventou || j.ventoChefe !== 0;
      etapas.add(etapaRuido(b.hp));
      const aberto = b.estado === 'aberto';
      if (aberto) {
        j.corpo.x = b.x - 26;
        j.corpo.y = b.y + 12;
        j.corpo.lado = 1;
      } else {
        j.corpo.x = 8 * T;
        j.corpo.y = 11 * T;
      }
      const ev = j.passo({ ...PARADO, golpeApertado: aberto });
      if (ev.some((e) => e.tipo === 'etapa')) pausas++;
      if (ev.some((e) => e.tipo === 'polaridade')) trocouCor++;
    }
    expect(b.estado).toBe('morto');
    expect([...etapas].sort()).toEqual([1, 2, 3]);
    expect(pausas).toBe(2);
    expect(ventou).toBe(true);
    expect(trocouCor).toBeGreaterThan(0);
    for (let i = 0; i < RUIDO.fim + 5 && !j.fim; i++) j.passo(PARADO);
    expect(j.fim).toBe(true);
  });

  it('pegar o propulsor dá o Impulso e pegar o Alternador dá a troca de cor', () => {
    for (const [id, tipo] of [['F4-2', 'impulso'], ['F5-2', 'alternador']] as const) {
      const j = new Partida(id);
      j.inimigos = [];
      const it0 = j.itens.find((it) => it.tipo === tipo)!;
      j.corpo.x = it0.x;
      j.corpo.y = it0.y;
      expect(tipo === 'impulso' ? j.temImpulso : j.temAlternador).toBe(false);
      j.passo(PARADO);
      expect(tipo === 'impulso' ? j.temImpulso : j.temAlternador, tipo).toBe(true);
    }
  });
});
