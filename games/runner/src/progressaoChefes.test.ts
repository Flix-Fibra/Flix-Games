import { describe, expect, it } from 'vitest';
import { createPlayer, hitbox, stepPlayer } from './logic';
import { atingiu, dificuldade, ESCALA_CHEFE, ORDEM_CHEFES, poseDeEspera, posicaoDaArena, QUADROS, quadroDoAtaque, ritmoAtaque, sortearAtaque, TEMPO_QUADRO } from './progressaoChefes';

describe('duelos dos portais', () => {
  it('repete o elenco com uma rodada de cinco esquivas e um soco a mais por encontro', () => {
    for (let n = 1; n <= 20; n++) {
      expect(dificuldade(n).chefe).toBe(ORDEM_CHEFES[(n - 1) % ORDEM_CHEFES.length]);
      expect(dificuldade(n).ataques).toBe(n * 5);
      expect(dificuldade(n).socos).toBe(n);
      expect(dificuldade(n + 1).velocidade).toBeGreaterThan(dificuldade(n).velocidade);
    }
    expect(sortearAtaque('alto', 2, () => 0)).toBe('terrestre');
    expect(sortearAtaque('terrestre', 2, () => 1)).toBe('alto');
  });

  it('mantém o corpo de todos os chefes distante e a arena inteira visível', () => {
    for (const largura of [800, 960, 1280]) {
      for (const chefe of ORDEM_CHEFES) {
        const arena = posicaoDaArena(largura, chefe);
        const pose = poseDeEspera(chefe);
        expect(arena.xJulya / largura).toBeCloseTo(.105, 2);
        expect(largura - (arena.origemChefe + pose.direita * ESCALA_CHEFE)).toBe(16);
        expect(arena.centroChefe - arena.xJulya).toBeGreaterThan(largura * .68);
      }
    }
  });

  for (const [i, chefe] of ORDEM_CHEFES.entries()) {
    it(chefe + ' permite as duas esquivas e pune ficar parado', () => {
      for (const fps of [20, 30, 60, 120]) {
        const dt = 1 / fps;
        for (const ataque of ['alto', 'terrestre'] as const) {
          const velocidade = dificuldade(i + 1).velocidade;
          const ritmo = ritmoAtaque(chefe, ataque, velocidade);
          const acertaParado = (q: number) => atingiu(chefe, ataque, q, false, 0, 61);
          const primeiro = Array.from({length: QUADROS}, (_, q) => q).find(acertaParado);
          expect(primeiro).toBeDefined();
          const jogador = createPlayer();
          expect(ritmo.contatoEm - ritmo.disparoEm).toBeGreaterThanOrEqual(.42 / velocidade - 1e-9);
          expect(ritmo.contato).toBe(TEMPO_QUADRO / velocidade);
          const inicio = ritmo.contatoEm - .10;
          for (let t = 0; quadroDoAtaque(t, ritmo) < QUADROS; t += dt) {
            const pular = ataque === 'terrestre' && t >= inicio;
            stepPlayer(jogador, { jumpPressed: pular && t < inicio + dt, jumpHeld: pular, duckHeld: ataque === 'alto' }, dt);
            const box = hitbox(jogador, 250);
            expect(atingiu(chefe, ataque, quadroDoAtaque(t, ritmo), jogador.ducking, box.y0, box.y1)).toBe(false);
          }
        }
      }
    });
  }
});

