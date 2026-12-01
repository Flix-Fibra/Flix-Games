import Phaser from 'phaser';
import { desenharPlacaArcade, hudText } from '@flix/game-kit/src/phaserHud';
import { abrirGuia, botaoGuia } from '../guia';
import { SPEED_BASE } from '../logic';
import { prepararPrimeiroVideo, type EntradaDaPartida } from '../preparacaoDeVideos';
import { capaComercial, arquivoPercurso } from '../cenarioEmVideo';
import { GAME_H, GAME_W } from '../theme';

const ACCEPT_AFTER_MS = 350; // ignora o toque/tecla logo que a tela abre (evita começar sem querer depois de perder)

export class MenuScene extends Phaser.Scene {
  private openedAt = 0;
  private starting = false;
  private entrada?: EntradaDaPartida;
  private guia?: Phaser.GameObjects.Container;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.starting = false;
    this.entrada = prepararPrimeiroVideo(this.scene.get('Play'), arquivoPercurso('comercial', SPEED_BASE));
    this.openedAt = this.time.now;
    capaComercial(this);
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x000814, 0.5);

    // personagem à direita, abaixo do logo, no meio da altura da tela
    this.add.image(GAME_W - 172, GAME_H / 2 + 34, 'menu_personagem').setScale(0.5); // arte em 2x: nítida na tela de 2x

    // logo flutuando poucos pixels para cima e para baixo
    const logo = this.add.image(GAME_W / 2 - 145, 214, 'menu_logo').setScale(0.5);
    this.tweens.add({ targets: logo, y: logo.y - 8, duration: 1500, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });

    this.guia = undefined;
    const toque = this.sys.game.device.input.touch;
    const centro = GAME_W / 2 - 140;
    const jogar = () => this.start();
    const alternar = () => {
      if (this.guia) {
        this.guia.destroy();
        this.guia = undefined;
      } else {
        this.guia = abrirGuia(this, alternar);
      }
    };
    this.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive().on('pointerdown', jogar);
    const inicio = botaoGuia(this, centro - 34, 384, 154, 56, 'JOGAR', jogar, true, 3);
    const ajuda = botaoGuia(this, centro + 83, 384, 56, 56, '?', alternar, false, 3);
    const placa = ajuda.getAt(0) as Phaser.GameObjects.Graphics;
    const icone = ajuda.getAt(1) as Phaser.GameObjects.BitmapText;
    const nome = hudText(this, 0, -1, '', 3).setOrigin(0, .5);
    ajuda.add(nome);
    const expansao = { valor: 0 };
    const animarAjuda = (valor: number) => {
      this.tweens.killTweensOf(expansao);
      this.tweens.add({ targets: expansao, valor, duration: 200, ease: 'Sine.easeInOut',
        onUpdate: () => {
          const extra = Math.round(198 * expansao.valor);
          const largura = 56 + extra;
          inicio.x = centro - 34 - extra / 2;
          ajuda.setSize(largura, 56);
          ajuda.input!.hitArea.setTo(0, 0, largura, 56);
          desenharPlacaArcade(placa, largura, 56, 3, true, -28);
          icone.x = extra / 2;
          nome.setX(-largura / 2 + 15).setText('COMO JOGAR'.slice(0, Math.floor(expansao.valor * 10)));
        },
      });
    };
    ajuda.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) animarAjuda(1); });
    ajuda.on('pointerout', () => animarAjuda(0));
    hudText(this, centro, 433, toque ? 'ARRASTE ▲ PARA PULAR  /  ▼ PARA ABAIXAR' : 'ESPAÇO INICIA   W / ▲ PULA   S / ▼ ABAIXA', 1.65).setOrigin(.5);
    const kb = this.input.keyboard!;
    kb.addCapture([Phaser.Input.Keyboard.KeyCodes.SPACE]);
    const teclado = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === '?' || e.code === 'KeyH' || (e.code === 'Escape' && this.guia)) alternar();
      else if (e.code === 'Space' || e.code === 'Enter') jogar();
    };
    kb.on('keydown', teclado);
    // o hub pode pedir a reinicialização enquanto o menu está aberto: começa a partida
    const onRestart = () => this.start(true);
    this.game.events.on('hub-restart', onRestart);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hub-restart', onRestart);
      kb.off('keydown', teclado);
      this.entrada?.primeiroVideo?.clip.destroy();
      this.entrada = undefined;
    });
  }

  private start(force = false): void {
    if (this.starting || (this.guia && !force) || (!force && this.time.now - this.openedAt < ACCEPT_AFTER_MS)) return;
    this.starting = true;
    const entrada = this.entrada;
    this.entrada = undefined;
    this.scene.start('Play', entrada);
  }
}
