import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { TELA_H, TELA_W, lerRecorde } from '../tela';
import { som } from '../som';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const toque = this.registry.get('toque') as boolean;
    this.add.image(TELA_W / 2, TELA_H / 2, 'fundo-titulo');
    this.add.rectangle(TELA_W / 2, 70, TELA_W, 140, 0x0a1230, 0.55);
    this.add.image(TELA_W / 2, 72, 'logo');

    const faixa = this.add.rectangle(TELA_W / 2, TELA_H - 92, TELA_W, 150, 0x0a1230, 0.78);
    void faixa;
    const comecar = hudText(this, TELA_W / 2, TELA_H - 150, toque ? 'TOQUE PARA COMEÇAR' : 'APERTE ESPAÇO PARA COMEÇAR', 4)
      .setOrigin(0.5, 0)
      .setTint(0xf6e7c1);
    this.tweens.add({ targets: comecar, alpha: 0.25, duration: 520, yoyo: true, repeat: -1 });
    const dica = toque
      ? 'SETAS PARA ANDAR · BOTÃO AZUL JOGA O PÓ MÁGICO'
      : 'SETAS OU WASD PARA ANDAR · ESPAÇO OU Z JOGA O PÓ MÁGICO';
    hudText(this, TELA_W / 2, TELA_H - 98, dica, 2).setOrigin(0.5, 0);
    hudText(this, TELA_W / 2, TELA_H - 70, 'PISE NAS PEÇAS PARA MONTAR OS BONECOS DE NEVE NOS TRENÓS', 2).setOrigin(0.5, 0);
    const rec = lerRecorde();
    if (rec > 0) hudText(this, TELA_W / 2, TELA_H - 40, `RECORDE ${rec}`, 2).setOrigin(0.5, 0).setTint(0xffd75e);

    let foi = false;
    const ir = () => {
      if (foi) return;
      foi = true;
      som.liberar();
      som.tocar('comecar');
      this.scene.start('Play');
    };
    this.input.keyboard?.once('keydown-SPACE', ir);
    this.input.keyboard?.once('keydown-ENTER', ir);
    this.input.once('pointerup', ir);
  }
}
