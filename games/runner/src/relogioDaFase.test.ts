import { describe, expect, it } from 'vitest';
import { RelogioDaFase } from './relogioDaFase';

describe('duração das fases de corrida', () => {
  it('abre o portal aos 60 segundos ativos inclusive entre quadros lentos', () => {
    const fase = new RelogioDaFase();
    fase.atualizar(200);
    fase.atualizar(60_199);
    expect(fase.restante).toBeCloseTo(.001);
    expect(fase.progresso).toBeLessThan(1);
    fase.atualizar(60_200);
    expect(fase.progresso).toBe(1);
    fase.atualizar(60_850);
    expect(fase.restante).toBe(0);
  });

  it('preserva o ponto da corrida na pausa e dá um minuto inteiro à próxima fase', () => {
    const fase = new RelogioDaFase();
    fase.atualizar(10_000);
    fase.atualizar(45_000);
    fase.pausar();
    fase.atualizar(200_000);
    expect(fase.restante).toBe(25);
    fase.atualizar(225_000);
    expect(fase.restante).toBe(0);
    fase.reiniciar();
    fase.atualizar(250_000);
    expect(fase.restante).toBe(60);
    expect(fase.progresso).toBe(0);
  });
});
