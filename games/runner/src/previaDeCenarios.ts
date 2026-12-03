/// <reference types="vite/client" />
import Phaser from 'phaser';
import { CenarioInfinito, carregarCenarioInfinito, CLIMAS, TRECHOS, type Clima } from './cenarioInfinito';
import { ACELERACAO_MANUAL, speedAt } from './logic';
import { DURACAO_FASE_S } from './relogioDaFase';
import { GAME_H, GAME_W, GROUND_Y, PLAYER_X, SPRITE_ANCHOR, SPRITE_SCALE } from './theme';

const trecho = document.querySelector<HTMLSelectElement>('#trecho')!;
const clima = document.querySelector<HTMLSelectElement>('#clima')!;
const velocidade = document.querySelector<HTMLSelectElement>('#velocidade')!;
const alternar = document.querySelector<HTMLButtonElement>('#alternar')!;
const posicao = document.querySelector<HTMLInputElement>('#posicao')!;
const tempo = document.querySelector<HTMLOutputElement>('#tempo')!;
const aviso = document.querySelector<HTMLParagraphElement>('#aviso')!;
const painel = document.querySelector<HTMLFieldSetElement>('#painel')!;
const nomes: Record<Clima, string> = {
  manha: 'Manhã', 'por-do-sol': 'Pôr do sol', noite: 'Noite', eclipse: 'Eclipse', 'arco-iris': 'Arco-íris',
};
for (const [id, info] of Object.entries(TRECHOS)) trecho.add(new Option(info.placa, id));
for (const id of CLIMAS) clima.add(new Option(nomes[id], id));
const consulta = new URLSearchParams(location.search);
const trechoInicial = consulta.get('trecho') ?? 'rj';
const climaInicial = consulta.get('clima') ?? 'manha';
trecho.value = Object.hasOwn(TRECHOS, trechoInicial) ? trechoInicial : 'rj';
clima.value = CLIMAS.includes(climaInicial as Clima) ? climaInicial : 'manha';
posicao.max = String(DURACAO_FASE_S);
const exibirTempo = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

class Previa extends Phaser.Scene {
  private cenario!: CenarioInfinito;
  private julya!: Phaser.GameObjects.Image;
  private segundos = 0;
  private distancia = 0;
  private rodando = true;
  private proximaPosicao?: number;
  private falha = false;

  preload(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      this.falha = true;
      aviso.hidden = false;
      aviso.textContent = 'Falha ao carregar o recurso ' + file.key + '.';
    });
    carregarCenarioInfinito(this);
    for (let i = 0; i < 4; i++) this.load.image('previa-run-' + i, 'img/personagem/run_' + i + '.png');
  }

  create(): void {
    if (!this.textures.exists('inf/ceu/manha')) {
      this.falha = true;
      aviso.textContent = 'A imagem do céu de manhã está indisponível.';
    }
    const eventos = new AbortController();
    const aoOuvir = { signal: eventos.signal };
    this.cenario = this.montar();
    this.add.ellipse(PLAYER_X, GROUND_Y + 2, 56, 10, 0x000000, .32);
    this.julya = this.add.image(PLAYER_X, GROUND_Y, 'previa-run-0').setScale(SPRITE_SCALE);
    this.desenhar();
    const trocar = () => {
      this.cenario.destroy();
      this.cenario = this.montar();
      this.buscar(this.proximaPosicao ?? this.segundos);
    };
    trecho.addEventListener('change', trocar, aoOuvir);
    clima.addEventListener('change', trocar, aoOuvir);
    posicao.addEventListener('input', () => {
      this.proximaPosicao = posicao.valueAsNumber;
      this.rodando = false;
      alternar.textContent = 'Continuar';
    }, aoOuvir);
    alternar.addEventListener('click', () => {
      if (this.segundos >= DURACAO_FASE_S) this.buscar(0);
      this.rodando = !this.rodando;
      alternar.textContent = this.rodando ? 'Pausar' : 'Continuar';
    }, aoOuvir);
    const atualizarMarcos = () => this.cenario.posicionar(this.distancia);
    this.load.on(Phaser.Loader.Events.COMPLETE, atualizarMarcos);
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.load.off(Phaser.Loader.Events.COMPLETE, atualizarMarcos);
      eventos.abort();
      this.cenario.destroy();
      painel.disabled = true;
    });
    painel.disabled = false;
    aviso.hidden = !this.falha;
  }

  private montar(): CenarioInfinito {
    return new CenarioInfinito(this, trecho.value, 0, clima.value as Clima);
  }

  private mover(dt: number): void {
    const fator = velocidade.value === 'acelerada' ? ACELERACAO_MANUAL : 1;
    this.distancia += speedAt(this.segundos + dt / 2) * fator * dt;
    this.segundos += dt;
  }

  private buscar(alvo: number): void {
    this.segundos = 0;
    this.distancia = 0;
    // Integra a curva de aceleração até o ponto escolhido na régua.
    while (alvo - this.segundos > .00001) this.mover(Math.min(.1, alvo - this.segundos));
    this.segundos = alvo;
    this.cenario.posicionar(this.distancia);
    if (!this.rodando) alternar.textContent = alvo >= DURACAO_FASE_S ? 'Reiniciar' : 'Continuar';
    this.desenhar();
  }

  private desenhar(): void {
    const frame = Math.floor(this.distancia / 26) % 4;
    this.julya.setTexture('previa-run-' + frame).setOrigin(SPRITE_ANCHOR['run_' + frame], 1);
    const decimos = Math.round(this.segundos * 10) / 10;
    if (posicao.valueAsNumber !== decimos) posicao.valueAsNumber = decimos;
    const rotulo = exibirTempo(this.segundos) + ' / ' + exibirTempo(DURACAO_FASE_S);
    if (tempo.value !== rotulo) tempo.value = rotulo;
  }

  update(_agora: number, delta: number): void {
    if (this.proximaPosicao !== undefined) {
      this.buscar(this.proximaPosicao);
      this.proximaPosicao = undefined;
    }
    if (!this.rodando) return;
    this.mover(Math.min(delta / 1000, .1, DURACAO_FASE_S - this.segundos));
    this.cenario.posicionar(this.distancia);
    if (this.segundos >= DURACAO_FASE_S) {
      this.rodando = false;
      alternar.textContent = 'Reiniciar';
    }
    this.desenhar();
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'visor', width: GAME_W, height: GAME_H,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  backgroundColor: '#223047', audio: { noAudio: true }, scene: [Previa],
});
if (import.meta.hot) import.meta.hot.dispose(() => game.destroy(true));
