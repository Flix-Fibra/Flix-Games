import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { capaFilme } from '../cenarioEmVideo';
import { GAME_H, GAME_W } from '../theme';

const ACCEPT_AFTER_MS = 350; // ignora o toque/tecla logo que a tela abre (evita começar sem querer depois de perder)

export class MenuScene extends Phaser.Scene {
  private openedAt = 0;
  private starting = false;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.starting = false;
    this.openedAt = this.time.now;
    capaFilme(this, 'comercial');
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x000814, 0.5);

    // personagem à direita, abaixo do logo, no meio da altura da tela
    this.add.image(GAME_W - 172, GAME_H / 2 + 34, 'menu_personagem').setScale(0.5); // arte em 2x: nítida na tela de 2x

    // logo flutuando poucos pixels para cima e para baixo
    const logo = this.add.image(GAME_W / 2 - 145, 214, 'menu_logo').setScale(0.5);
    this.tweens.add({ targets: logo, y: logo.y - 8, duration: 1500, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });

    // textos na fonte pixel do placar (mesma de todos os jogos Flix)
    // no celular, os textos falam de toque e arrasto; no computador, de teclas
    const toque = this.sys.game.device.input.touch;
    const prompt = this.add.container(GAME_W / 2 - 150, 392, [
      hudText(this, 0, -16, toque ? 'TOQUE NA TELA' : 'TOQUE OU APERTE ESPAÇO', 3).setOrigin(0.5),
      hudText(this, 0, 18, 'PARA JOGAR', 3).setOrigin(0.5),
    ]);
    this.tweens.add({ targets: prompt, alpha: 0.45, duration: 800, yoyo: true, repeat: -1 });
    hudText(this, GAME_W / 2 - 150, 466, toque ? 'ARRASTE ▲ PULAR   ARRASTE ▼ ABAIXAR   ⊕ ATIRAR' : '▲ PULAR   ▼ ABAIXAR   ESPAÇO ATIRA (COM A ARMA)', 1.5).setOrigin(0.5);

    const kb = this.input.keyboard!;
    kb.addCapture([Phaser.Input.Keyboard.KeyCodes.SPACE]);
    kb.on('keydown-SPACE', () => this.start());
    kb.on('keydown-ENTER', () => this.start());
    this.input.on('pointerdown', () => this.start());
    // o hub pode pedir a reinicialização enquanto o menu está aberto: começa a partida
    const onRestart = () => this.start(true);
    this.game.events.on('hub-restart', onRestart);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hub-restart', onRestart);
      kb.off('keydown-SPACE');
      kb.off('keydown-ENTER');
    });
  }

  private start(force = false): void {
    if (this.starting || (!force && this.time.now - this.openedAt < ACCEPT_AFTER_MS)) return;
    this.starting = true;
    this.scene.start('Play');
  }
}
