import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { GAME_W, MARGEM_X } from './theme';

const ALTURA = 46;
const DURACAO_PERDA = .52;

export class HudChefe {
  private readonly placa: Phaser.GameObjects.Container;
  private readonly trilho: number;
  private readonly barra: Phaser.GameObjects.Graphics;
  private readonly vida: Phaser.GameObjects.BitmapText;
  private restante: number;
  private vidaExibida: number;
  private perdaPorSegundo = 0;

  get topo(): number { return this.placa.y; }

  constructor(scene: Phaser.Scene, nome: string, x: number, topo: number, private readonly maximo: number) {
    const titulo = hudText(scene, 0, 13, nome.toUpperCase(), 2).setOrigin(.5).setTint(0xffebff);
    const w = Math.max(164, Math.ceil(titulo.width / 2) * 2 + 34);
    const esquerda = Phaser.Math.Clamp(x - w / 2, MARGEM_X, GAME_W - MARGEM_X - w);
    this.placa = scene.add.container(Math.round(esquerda), Math.round(topo) - ALTURA - 8).setName('hud-chefe').setDepth(15);
    titulo.setX(w / 2);
    const moldura = scene.add.graphics();
    // Perfil metálico em degraus, com as quinas iluminadas na cor do portal da arena.
    moldura.fillStyle(0x0b1020).fillRect(6, 0, w - 12, ALTURA)
      .fillRect(3, 3, w - 6, ALTURA - 6).fillRect(0, 6, w, ALTURA - 12);
    moldura.fillStyle(0x5a4677).fillRect(6, 2, w - 12, ALTURA - 4)
      .fillRect(2, 6, w - 4, ALTURA - 12);
    moldura.fillStyle(0x192138).fillRect(7, 5, w - 14, ALTURA - 10)
      .fillRect(5, 7, w - 10, ALTURA - 14);
    moldura.fillStyle(0x30294a).fillRect(7, 5, w - 14, 17);
    moldura.fillStyle(0xcb9afa).fillRect(8, 2, 27, 2).fillRect(w - 35, 2, 27, 2);
    moldura.fillStyle(0x957bc3).fillRect(4, 4, 4, 2).fillRect(w - 8, 4, 4, 2);
    this.barra = scene.add.graphics();
    this.vida = hudText(scene, w - 9, 33, '', 1.5).setOrigin(1, .5).setTint(0xf5e7ff);
    this.placa.add([moldura, titulo, this.barra, this.vida]);
    // Reserva sempre os dígitos da vida cheia para que o trilho não mude ao levar dano.
    this.trilho = w - 31 - (String(maximo).length * 2 + 1) * 9;
    this.restante = this.vidaExibida = maximo;
    this.definirVida(maximo);
  }

  definirVida(vida: number): void {
    this.restante = Phaser.Math.Clamp(vida, 0, this.maximo);
    this.vida.setText(`${this.restante}/${this.maximo}`);
    this.vidaExibida = Math.max(this.vidaExibida, this.restante);
    this.perdaPorSegundo = (this.vidaExibida - this.restante) / DURACAO_PERDA;
    this.pintarBarra();
  }

  avancar(dt: number): void {
    if (this.vidaExibida <= this.restante || dt <= 0) return;
    this.vidaExibida = Math.max(this.restante, this.vidaExibida - dt * this.perdaPorSegundo);
    this.pintarBarra();
  }

  private pintarBarra(): void {
    const trilho = this.trilho;
    const carga = Math.round(trilho * this.restante / this.maximo);
    const rastro = Math.round(trilho * this.vidaExibida / this.maximo) - carga;
    const g = this.barra.clear();
    g.fillStyle(0x0a0d1b).fillRect(8, 25, trilho + 4, 15);
    g.fillStyle(0x41374f).fillRect(10, 27, trilho, 11);
    g.fillStyle(0xaa49d7).fillRect(10, 27, carga, 11);
    g.fillStyle(0xf4bcff).fillRect(10, 27, carga, 2);
    g.fillStyle(0x7134a5).fillRect(10, 35, carga, 3);
    if (rastro > 0) {
      g.fillStyle(0xd48bda).fillRect(10 + carga, 27, rastro, 11);
      g.fillStyle(0xffddfa).fillRect(10 + carga, 27, rastro, 2);
    }
    if (trilho / this.maximo >= 9) {
      g.fillStyle(0x201c35);
      for (let ponto = 1; ponto < this.maximo; ponto++) {
        g.fillRect(9 + Math.round(trilho * ponto / this.maximo), 27, 2, 11);
      }
    }
  }

  destruir(): void {
    this.placa.destroy();
  }
}
