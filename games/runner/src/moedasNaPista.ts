import type Phaser from 'phaser';
import { circleHitsBox, hitbox, type Player } from './logic';
import { GAME_W, GROUND_Y, PLAYER_X } from './theme';

export class MoedasNaPista {
  private moedas: Phaser.GameObjects.Image[] = [];
  private intervalo = 0;
  private trecho = 0;

  constructor(private scene: Phaser.Scene, private nivelIma: number) {}

  limpar(): void {
    this.moedas.forEach(m => m.destroy());
    this.moedas = [];
    this.intervalo = 240;
  }

  atualizar(player: Player, avanco: number, dt: number, portalX: number): number {
    this.intervalo -= avanco;
    if (this.intervalo <= 0 && portalX > GAME_W + 340) {
      const arco = this.trecho++ % 3 === 1;
      for (let i = 0; i < 5; i++) {
        const altura = arco ? 60 + Math.sin(Math.PI * i / 4) * 76 : 40;
        const moeda = this.scene.add.image(GAME_W + 24 + i * 44, GROUND_Y - altura, 'moeda')
          .setDepth(7).setDisplaySize(24, 24);
        this.moedas.push(moeda);
      }
      this.intervalo = 810;
    }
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
      const pegou = circleHitsBox(moeda.x, GROUND_Y - moeda.y, 12, box);
      if (pegou || moeda.x < -24) {
        if (pegou) total++;
        moeda.destroy();
        this.moedas.splice(i, 1);
      }
    }
    return total;
  }
}
