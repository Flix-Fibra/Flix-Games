import type Phaser from 'phaser';
import { circleHitsBox, hitbox, type Player } from './logic';
import { GAME_W, GROUND_Y, PLAYER_X } from './theme';

const DIAMETRO = 40;
const PASSO = 68;
const FOLGA_ITEM = 108; // cobre o brilho do equipamento, a moeda e uma margem visual

export class MoedasNaPista {
  private moedas: Phaser.GameObjects.Sprite[] = [];
  private intervalo = 0;
  private trecho = 0;

  constructor(private scene: Phaser.Scene, private nivelIma: number) {}

  limpar(): void {
    this.moedas.forEach(m => m.destroy());
    this.moedas = [];
    this.intervalo = 240;
  }

  livreParaItem(x: number): boolean {
    return this.moedas.every(m => Math.abs(m.x - x) > FOLGA_ITEM);
  }

  tentarGerar(avanco: number, portalX: number, itens: readonly { x: number }[], distanciaAteItem: number): void {
    this.intervalo -= avanco;
    if (this.intervalo > 0 || portalX <= GAME_W + 340) return;
    const inicio = GAME_W + 24;
    const fim = inicio + 2 * PASSO;
    // Reserve a fileira inteira e a janela do próximo equipamento, inclusive entre duas moedas.
    if (distanciaAteItem <= fim - (GAME_W + 60) + FOLGA_ITEM ||
        itens.some(item => item.x >= inicio - FOLGA_ITEM && item.x <= fim + FOLGA_ITEM)) return;
    const arco = this.trecho++ % 3 === 1;
    for (let i = 0; i < 3; i++) {
      const altura = arco ? (i === 1 ? 135 : 82) : 40;
      const moeda = this.scene.add.sprite(inicio + i * PASSO, GROUND_Y - altura, 'moeda-giro')
        .setDepth(7).setDisplaySize(DIAMETRO, DIAMETRO).play('giro-da-moeda');
      this.moedas.push(moeda);
    }
    this.intervalo = 1250;
  }

  atualizar(player: Player, avanco: number, dt: number): number {
    const box = hitbox(player, PLAYER_X);
    const centroY = (box.y0 + box.y1) / 2;
    let total = 0;
    for (let i = this.moedas.length - 1; i >= 0; i--) {
      const moeda = this.moedas[i]!;
      moeda.x -= avanco;
      if (this.nivelIma) {
        const dx = PLAYER_X - moeda.x, dy = GROUND_Y - centroY - moeda.y;
        const distancia = Math.hypot(dx, dy);
        if (distancia > 0 && distancia < 55 + this.nivelIma * 35) {
          const passo = Math.min(1, 720 * dt / distancia);
          moeda.x += dx * passo;
          moeda.y += dy * passo;
        }
      }
      const pegou = circleHitsBox(moeda.x, GROUND_Y - moeda.y, DIAMETRO / 2, box);
      if (pegou || moeda.x < -DIAMETRO) {
        if (pegou) total++;
        moeda.destroy();
        this.moedas.splice(i, 1);
      }
    }
    return total;
  }
}
