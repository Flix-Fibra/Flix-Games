export const DURACAO_FASE_S = 60;

/** Tempo real de corrida ativa, independente do passo limitado da física em PCs lentos. */
export class RelogioDaFase {
  private milissegundos = 0;
  private ultimaAtualizacao?: number;

  get decorrido(): number { return this.milissegundos / 1000; }
  get restante(): number { return DURACAO_FASE_S - this.decorrido; }
  get progresso(): number { return this.decorrido / DURACAO_FASE_S; }

  atualizar(agora: number): void {
    if (this.ultimaAtualizacao !== undefined) {
      this.milissegundos = Math.min(DURACAO_FASE_S * 1000, this.milissegundos + agora - this.ultimaAtualizacao);
    }
    this.ultimaAtualizacao = agora;
  }

  pausar(): void {
    this.ultimaAtualizacao = undefined;
  }

  reiniciar(): void {
    this.milissegundos = 0;
    this.pausar();
  }
}
