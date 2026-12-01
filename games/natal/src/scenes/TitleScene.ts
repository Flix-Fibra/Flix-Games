import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { TELA_H, TELA_W, gravarModo, lerModo, lerRecorde, type Modo } from '../tela';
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

    // escolha do visual: 2D (pixel art) ou 3D
    let modo: Modo = lerModo();
    const Y = TELA_H - 222;
    this.add.rectangle(TELA_W / 2, Y - 18, 520, 100, 0x0a1230, 0.7);
    const botoes = (['2d', '3d'] as const).map((m, i) => {
      const x = TELA_W / 2 + (i ? 118 : -118);
      const caixa = this.add.rectangle(x, Y, 216, 50, 0x0a1230, 0.85).setStrokeStyle(3, 0x9fc3ff);
      const txt = hudText(this, x, Y, m === '2d' ? '2D CLÁSSICO' : '3D', 3).setOrigin(0.5);
      return { m, x, caixa, txt };
    });
    hudText(this, TELA_W / 2, Y - 46, toque ? 'TOQUE PARA ESCOLHER O VISUAL' : 'VISUAL: SETAS PARA ESCOLHER', 2).setOrigin(0.5).setTint(0x9fc3ff);
    const marcar = (m: Modo) => {
      modo = m;
      gravarModo(m);
      for (const b of botoes) {
        const sel = b.m === m;
        b.caixa.setFillStyle(sel ? 0xd4142c : 0x0a1230, sel ? 1 : 0.85).setStrokeStyle(3, sel ? 0xffd75e : 0x9fc3ff);
        b.txt.setTint(sel ? 0xffffff : 0x9fc3ff);
      }
    };
    marcar(modo);
    // o 3D (Three.js) só é baixado aqui, se for escolhido
    const carregar3D = () =>
      this.registry.get('Mundo3D')
        ? Promise.resolve()
        : import('../mundo/mundo').then((mod) => void this.registry.set('Mundo3D', mod.Mundo3D));

    let foi = false;
    const ir = () => {
      if (foi) return;
      foi = true;
      som.liberar();
      som.tocar('comecar');
      const iniciar = () => this.scene.start('Play');
      if (modo === '3d') {
        comecar.setText('CARREGANDO 3D...');
        carregar3D().then(iniciar, () => {
          // sem 3D (falhou ao baixar): vai no 2D
          marcar('2d');
          iniciar();
        });
      } else iniciar();
    };
    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => marcar('2d'));
    kb?.on('keydown-RIGHT', () => marcar('3d'));
    kb?.on('keydown-TWO', () => marcar('2d'));
    kb?.on('keydown-THREE', () => marcar('3d'));
    kb?.once('keydown-SPACE', ir);
    kb?.once('keydown-ENTER', ir);
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const b = botoes.find((b) => Math.abs(p.x - b.x) < 110 && Math.abs(p.y - Y) < 30);
      if (b) marcar(b.m);
      else ir();
    });
  }
}
