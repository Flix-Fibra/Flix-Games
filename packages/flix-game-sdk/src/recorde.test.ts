import { describe, expect, it } from 'vitest';
import { criarRecorde } from './recorde';

describe('recorde do jogador', () => {
  it('usa o recorde do servidor e guarda o melhor da sessão', () => {
    const r = criarRecorde('teste:maior');
    let avisos = 0;
    r.aoReceber(() => avisos++);
    expect(r.ler()).toBe(0);
    r.doHub(120);
    expect(r.ler()).toBe(120);
    expect(r.gravar(80)).toBe(120);
    expect(r.gravar(150)).toBe(150);
    r.doHub(130);
    expect(r.ler()).toBe(150);
    expect(avisos).toBe(1);
  });
  it('no minigolfe vence o menor, e zero ou nulo não conta', () => {
    const r = criarRecorde('teste:menor', 'menor');
    r.doHub(null);
    expect(r.gravar(40)).toBe(40);
    r.doHub(32);
    expect(r.gravar(0)).toBe(32);
    expect(r.gravar(35)).toBe(32);
  });
});
