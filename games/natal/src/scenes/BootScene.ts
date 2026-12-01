import Phaser from 'phaser';
import arte from '../arte.json';
import { registerHudFont } from '@flix/game-kit/src/phaserHud';
import { LARG_PARTE, PARTES } from '../logic';

type Info = { w: number; h: number; n: number };
const ARTE = arte as Record<string, Info>;

/** Carrega a arte (tiras feitas por scripts/natal/preparar-arte.py) e cria as animações. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    for (const [nome, i] of Object.entries(ARTE)) {
      if (i.n > 1) this.load.spritesheet(nome, `img/${nome}.png`, { frameWidth: i.w, frameHeight: i.h });
      else this.load.image(nome, `img/${nome}.png`);
    }
    this.load.image('fundo-vila', 'img/fundo-vila.jpg');
    this.load.image('fundo-titulo', 'img/fundo-titulo.jpg');
  }

  create(): void {
    registerHudFont(this);
    // peças do boneco em 16 partes de 8 px (cada parte afunda sozinha, deslizando)
    for (const nome of ['peca-base', 'peca-tronco', 'peca-cachecol', 'peca-cabeca']) {
      const t = this.textures.get(nome);
      const h = t.getSourceImage().height;
      for (let i = 0; i < PARTES; i++) t.add(`s${i}`, 0, i * LARG_PARTE, 0, LARG_PARTE, h);
    }
    const anim = (key: string, tira: string, frames: number[], fps: number, repeat = -1) =>
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(tira, { frames }), frameRate: fps, repeat });
    anim('noel-andar', 'noel-andar', [0, 1, 2, 3], 9);
    anim('noel-escada', 'noel-escada', [0, 1], 7);
    for (const t of ['biscoito', 'bengala', 'fuligem']) {
      anim(`${t}-andar`, `${t}-andar`, [0, 1], 6);
      anim(`${t}-escada`, `${t}-escada`, [0, 1], 6);
    }
    anim('po', 'po-magico', [0, 1, 2, 3], 9, 0);
    this.scene.start('Title');
  }
}
