import { SCENES } from './theme';

/** O desenho do fundo antecipa a próxima fase. A consulta ao mesmo trecho deve dar o mesmo sorteio. */
export class Rota {
  private sorteados: number[] = [];

  cenario(etapa: number): (typeof SCENES)[number] {
    if (etapa < SCENES.length) return SCENES[etapa]!;
    const posicao = etapa - SCENES.length;
    while (this.sorteados.length <= posicao) {
      const anterior = this.sorteados[this.sorteados.length - 1] ?? SCENES.length - 1;
      const indice = Math.floor(Math.random() * (SCENES.length - 1));
      this.sorteados.push(indice >= anterior ? indice + 1 : indice);
    }
    return SCENES[this.sorteados[posicao]!]!;
  }
}
