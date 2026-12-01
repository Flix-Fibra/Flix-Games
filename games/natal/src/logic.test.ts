import { describe, expect, it } from 'vitest';
import { NIVEIS } from './levels';
import {
  ANDARES,
  COLS,
  FUNDO_TRENO,
  Jogo,
  Mapa,
  PARTES,
  PO_BONECO,
  PO_BONUS,
  PO_INICIAL,
  TILE,
  andarY,
  colX,
  pecaY,
  type Entrada,
} from './logic';

/** todas as partes pisadas menos as da última coluna (o Noel pisa nelas parado na coluna 4) */
function quaseTudo(): boolean[] {
  return Array.from({ length: PARTES }, (_, i) => i < PARTES - 4);
}

const PARADO: Entrada = { h: 0, v: 0, po: false };
const DT = 1 / 60;

function rodar(j: Jogo, seg: number, ent: Entrada = PARADO): void {
  for (let i = 0; i < Math.round(seg / DT); i++) j.atualizar(DT, ent);
}

/** jogo sem inimigos (para testar as peças sozinhas) */
function semInimigos(fase = 0): Jogo {
  const j = new Jogo({ fase, aleatorio: () => 0.5 });
  j.inimigos = [];
  return j;
}

/** leva o Noel até a coluna c do andar r pela escada da coluna `escada` (teleporte para simplificar) */
function por(j: Jogo, c: number, r: number): void {
  j.noel.x = colX(c);
  j.noel.y = andarY(r);
}

describe('fases', () => {
  for (const [i, n] of NIVEIS.entries()) {
    describe(`fase ${i + 1}: ${n.nome}`, () => {
      const m = new Mapa(n);
      it('tem 6 andares e 5 fileiras de escada com 20 colunas', () => {
        expect(n.andares).toHaveLength(ANDARES);
        expect(n.escadas).toHaveLength(ANDARES - 1);
        for (const l of [...n.andares, ...n.escadas]) expect(l).toHaveLength(COLS);
      });
      it('toda escada tem piso nas duas pontas', () => {
        for (let r = 0; r < ANDARES - 1; r++)
          for (let c = 0; c < COLS; c++)
            if (m.temEscada(r, c)) {
              expect(m.temPiso(r, c), `escada ${r},${c} em cima`).toBe(true);
              expect(m.temPiso(r + 1, c), `escada ${r},${c} embaixo`).toBe(true);
            }
      });
      it('as peças começam em andares com piso embaixo, de cima para baixo', () => {
        for (const b of n.bonecos) {
          const vagas = m.vagas(b.col);
          for (const r of b.andares) expect(vagas, `boneco col ${b.col}`).toContain(r);
          for (let k = 1; k < 4; k++) expect(b.andares[k]!).toBeGreaterThan(b.andares[k - 1]!);
        }
      });
      it('início, entradas e bônus ficam em cima de piso', () => {
        for (const p of [n.inicio, n.bonus, ...n.entradas]) expect(m.temPiso(p.r, p.col)).toBe(true);
        for (const e of n.entradas) expect(e.col === 0 || e.col === COLS - 1).toBe(true);
      });
      it('dá para chegar em todo pedaço de piso a partir do início', () => {
        const visto = new Set<string>();
        const fila: [number, number][] = [[n.inicio.r, n.inicio.col]];
        while (fila.length) {
          const [r, c] = fila.pop()!;
          const k = `${r},${c}`;
          if (visto.has(k) || !m.temPiso(r, c)) continue;
          visto.add(k);
          fila.push([r, c - 1], [r, c + 1]);
          if (m.temEscada(r, c)) fila.push([r + 1, c]);
          if (m.temEscada(r - 1, c)) fila.push([r - 1, c]);
        }
        for (let r = 0; r < ANDARES; r++)
          for (let c = 0; c < COLS; c++) if (m.temPiso(r, c)) expect(visto.has(`${r},${c}`), `piso ${r},${c}`).toBe(true);
      });
    });
  }
});

describe('Noel', () => {
  it('anda no andar e não sai do piso', () => {
    const j = semInimigos();
    por(j, 1, 5);
    rodar(j, 1, { h: -1, v: 0, po: false });
    expect(j.noel.x).toBe(colX(0));
    expect(j.noel.y).toBe(andarY(5));
  });
  it('só sobe no centro de uma escada e para no andar de cima', () => {
    const j = semInimigos();
    // fase 1: escada entre os andares 4 e 5 na coluna 3
    por(j, 5, 5);
    rodar(j, 0.5, { h: 0, v: -1, po: false });
    expect(j.noel.y).toBe(andarY(5)); // longe da escada: não sobe
    j.noel.x = colX(3) + 6; // perto o bastante: encaixa
    rodar(j, 2, { h: 0, v: -1, po: false });
    expect(j.noel.x).toBe(colX(3));
    expect(j.noel.y).toBe(andarY(4)); // a escada acaba no andar 4
  });
});

describe('peças', () => {
  it('pisar nas 4 partes solta a peça, que cai até o próximo andar com piso', () => {
    const j = semInimigos();
    const p = j.pecas.find((q) => q.boneco === 0 && q.r === 3)!; // base do 1º boneco
    por(j, 1, 3);
    rodar(j, 0.2, { h: 1, v: 0, po: false });
    expect(p.pisadas.filter(Boolean).length).toBeGreaterThan(0);
    expect(p.estado).toBe('parada');
    rodar(j, 1.2, { h: 1, v: 0, po: false });
    expect(j.pontos).toBe(50);
    rodar(j, 2);
    expect(p.estado).toBe('parada');
    expect(p.r).toBe(4);
    expect(p.y).toBe(pecaY(4));
  });

  it('a peça que cai em cima de outra empurra ela para baixo (cadeia) e a última vai para o trenó', () => {
    const j = semInimigos();
    const [cab, cach, tron, base] = [0, 1, 2, 3].map((r) => j.pecas.find((q) => q.boneco === 0 && q.r === r)!);
    // manda a base para o andar 5 (últimos andares) antes
    base!.r = 5;
    base!.y = pecaY(5);
    por(j, 1, 2);
    rodar(j, 1.5, { h: 1, v: 0, po: false }); // solta o tronco (andar 2), que bate na... nada no 3 agora
    rodar(j, 3);
    expect(tron!.r).toBe(3);
    // solta o tronco de novo: cai no 4; depois no 5, onde está a base, que vai para o trenó
    por(j, 1, 3);
    rodar(j, 1.5, { h: 1, v: 0, po: false });
    rodar(j, 3);
    por(j, 1, 4);
    rodar(j, 1.5, { h: 1, v: 0, po: false });
    rodar(j, 3);
    expect(base!.estado).toBe('treno');
    expect(base!.y).toBe(FUNDO_TRENO);
    expect(tron!.r).toBe(5);
    expect(cab!.estado).toBe('parada');
    expect(cach!.estado).toBe('parada');
  });

  it('montar todos os bonecos completa a fase e passa para a próxima', () => {
    const j = semInimigos();
    for (const p of j.pecas) {
      p.estado = 'treno';
      p.y = FUNDO_TRENO;
    }
    rodar(j, 0.1);
    expect(j.estado).toBe('vitoria');
    rodar(j, 3);
    expect(j.fase).toBe(1);
    expect(j.pecas.every((p) => p.estado === 'parada')).toBe(true);
  });

  it('inimigo em cima da peça vai junto, ela cai um andar a mais e dá 1000 pontos', () => {
    const j = new Jogo({ aleatorio: () => 0.5 });
    const base = j.pecas.find((q) => q.boneco === 0 && q.r === 3)!;
    const e = j.inimigos[0]!;
    j.inimigos = [e];
    e.estado = 'congelado'; // parado em cima da peça
    e.t = 60;
    e.x = colX(4) - 2;
    e.y = andarY(3);
    base.pisadas = quaseTudo();
    por(j, 4, 3);
    rodar(j, 0.05);
    expect(base.estado).toBe('caindo');
    expect(e.estado).toBe('carona');
    rodar(j, 3);
    expect(base.r).toBe(5); // 3 -> 4 -> 5 (um a mais pelo inimigo)
    expect(["amassado", "fora"]).toContain(e.estado as string);
    expect(j.pontos).toBe(50 + 1000);
  });

  it('peça caindo esmaga inimigo que está embaixo (500 pontos)', () => {
    const j = new Jogo({ aleatorio: () => 0.5 });
    const base = j.pecas.find((q) => q.boneco === 0 && q.r === 3)!;
    const e = j.inimigos[0]!;
    j.inimigos = [e];
    e.estado = 'congelado';
    e.t = 60;
    e.x = colX(2);
    e.y = andarY(4);
    base.pisadas = quaseTudo();
    por(j, 4, 3);
    rodar(j, 2);
    expect(["amassado", "fora"]).toContain(e.estado as string);
    expect(j.pontos).toBe(50 + 500);
  });
});

describe('pó mágico e inimigos', () => {
  it('o pó congela o inimigo da frente e gasta uma carga', () => {
    const j = new Jogo({ aleatorio: () => 0.5 });
    const e = j.inimigos[0]!;
    j.inimigos = [e];
    por(j, 10, 5);
    e.estado = 'anda';
    e.x = colX(12);
    e.y = andarY(5);
    e.dir = 'L';
    j.noel.lado = 1;
    j.atualizar(DT, { h: 0, v: 0, po: true });
    rodar(j, 0.1);
    expect(e.estado).toBe('congelado');
    expect(j.po).toBe(PO_INICIAL - 1);
    rodar(j, 1);
    expect(j.estado).toBe('joga'); // congelado não pega o Noel
  });

  it('encostar num inimigo tira uma vida e recomeça as posições, mantendo as peças', () => {
    const j = new Jogo({ aleatorio: () => 0.5 });
    const p = j.pecas[0]!;
    p.pisadas[0] = true;
    const e = j.inimigos[0]!;
    j.inimigos = [e];
    por(j, 10, 5);
    e.estado = 'anda';
    e.x = colX(10) + 8;
    e.y = andarY(5);
    rodar(j, 0.05);
    expect(j.estado).toBe('pego');
    rodar(j, 2);
    expect(j.vidas).toBe(2);
    expect(j.estado).toBe('joga');
    expect(j.noel.x).toBe(colX(NIVEIS[0]!.inicio.col));
    expect(j.pecas[0]!.pisadas[0]).toBe(true);
  });

  it('inimigos andam pela grade sem sair dos andares e das escadas', () => {
    for (let f = 0; f < NIVEIS.length; f++) {
      let s = 7;
      const j = new Jogo({ fase: f, aleatorio: () => ((s = (s * 16807) % 2147483647) / 2147483647) });
      j.noel.x = -9999; // longe: ninguém pega o Noel
      j.noel.y = -9999;
      for (let i = 0; i < 60 * 40; i++) {
        j.atualizar(DT, PARADO);
        for (const e of j.inimigos) {
          if (e.estado !== 'anda') continue;
          const r = j.mapa.andarEm(e.y);
          const c = Math.floor(e.x / TILE);
          if (r >= 0) expect(j.mapa.temPiso(r, c), `fase ${f} inimigo em ${e.x},${e.y}`).toBe(true);
          else {
            expect(Math.abs(e.x - colX(c))).toBeLessThan(0.01);
            const k = [...Array(ANDARES).keys()].find((q) => andarY(q) < e.y && andarY(q + 1) > e.y)!;
            expect(j.mapa.temEscada(k, c), `fase ${f} escada em ${e.x},${e.y}`).toBe(true);
          }
        }
      }
      expect(j.inimigos.every((e) => e.estado === 'anda')).toBe(true);
    }
  });

  it('inimigos acabam chegando perto do Noel (perseguem)', () => {
    for (let f = 0; f < NIVEIS.length; f++) {
      const j = new Jogo({ fase: f, aleatorio: () => 0.5 });
      rodar(j, 25);
      expect(j.estado === 'pego' || j.vidas < 3, `fase ${f}`).toBe(true);
    }
  });
});

describe('pó mágico de prêmio', () => {
  it('derrubar o boneco completo no trenó dá +1 pó', () => {
    const j = semInimigos();
    const bon = j.pecas.filter((q) => q.boneco === 0);
    j.po = 2;
    for (const q of bon) if (q.tipo !== 3) {
      q.estado = 'treno';
      q.y = FUNDO_TRENO - q.tipo * 19;
    }
    const cab = bon.find((q) => q.tipo === 3)!;
    cab.r = 5;
    cab.y = pecaY(5);
    cab.pisadas = quaseTudo();
    por(j, 4, 5);
    rodar(j, 2);
    expect(cab.estado).toBe('treno');
    expect(j.po).toBe(2 + PO_BONECO);
  });

  it('pegar o item bônus dá +2 pó', () => {
    const j = semInimigos();
    j.po = 1;
    const b = NIVEIS[0]!.bonus;
    j.bonus = { x: colX(b.col), y: andarY(b.r), tipo: 0, t: 5 };
    por(j, b.col, b.r);
    rodar(j, 0.05);
    expect(j.bonus).toBeNull();
    expect(j.po).toBe(1 + PO_BONUS);
  });

  it('a peça só cai depois de pisar em todas as partes, inclusive a da ponta da fase', () => {
    const j = semInimigos();
    const p = j.pecas.find((q) => q.boneco === 3 && q.r === 4)!; // colunas 16 a 19, no canto direito
    por(j, 15, 4);
    rodar(j, 2, { h: 1, v: 0, po: false });
    expect(j.quedas).toBe(1);
    expect(p.r).toBe(5);
  });
});
