import { describe, expect, it } from 'vitest';
import { adquirir, catalogo, creditar, criarCarteira } from './economia';

describe('carteira do runner', () => {
  it('respeita o preço, o nível exibido e o limite de cada produto', () => {
    const c = criarCarteira();
    expect(adquirir(c, 'vida', 0)).toBe(false);
    c.saldo = 6500;
    expect(adquirir(c, 'vida', 0)).toBe(true);
    expect(adquirir(c, 'vida', 0)).toBe(false);
    expect(adquirir(c, 'vida', 1)).toBe(true);
    expect(adquirir(c, 'vida', 2)).toBe(false);
    expect(c.saldo).toBe(0);
  });
  it('paga o mesmo bônus em coletas individuais e agrupadas', () => {
    const c = criarCarteira(), outra = criarCarteira();
    c.niveis.bonus = outra.niveis.bonus = 2;
    for (let i = 0; i < 14; i++) creditar(c, 1);
    expect(creditar(outra, 14)).toBe(19);
    expect(c).toEqual(outra);
    expect(creditar(c, 1)).toBe(2);
  });
  it('equipa o cosmético ao comprar e cobra uma única vez', () => {
    const c = criarCarteira();
    c.saldo = catalogo.violeta.precos[0]!;
    expect(adquirir(c, 'violeta', 0)).toBe(true);
    expect(c.violeta).toBe(true);
    expect(adquirir(c, 'violeta', 0)).toBe(false);
    expect(c.saldo).toBe(0);
  });
});
