import Phaser from 'phaser';
import { desenharPlacaArcade, hudText } from '@flix/game-kit/src/phaserHud';
import { abrirGuia, botaoGuia } from '../guia';
import { abrirLoja } from '../loja';
import { carregarChefesVencidos } from '../chefesVencidos';
import { acessarCarteira, criarCarteira } from '../economia';
import { SPEED_BASE } from '../logic';
import { iniciarTrilha } from '../audio';
import { criarBotaoMusica } from '../botaoMusica';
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
    void carregarChefesVencidos(); // o guia mostra os chefes vencidos em qualquer aparelho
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
    const fechar = () => {
      this.guia?.destroy();
      this.guia = undefined;
    };
    const ajuda = () => { if (!this.guia) this.guia = abrirGuia(this, fechar); };
    const loja = () => { if (!this.guia) this.guia = abrirLoja(this, fechar); };
    this.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive().on('pointerdown', jogar);
    criarBotaoMusica(this, 32, 1);
    botaoGuia(this, centro, 384, 154, 56, 'JOGAR', jogar, true, 3);
    const atalho = (lado: number, legenda: string, abrir: () => void) => {
      const borda = centro + lado * 89;
      const botao = botaoGuia(this, borda + lado * 28, 384, 56, 56, lado > 0 ? '?' : '', abrir, false, 3);
      botao.setName(lado > 0 ? 'abrir-guia' : 'abrir-loja');
      const placa = botao.getAt(0) as Phaser.GameObjects.Graphics;
      const icone = lado > 0 ? botao.getAt(1) as Phaser.GameObjects.BitmapText :
        this.add.image(0, 0, 'moeda').setDisplaySize(34, 34);
      if (lado < 0) botao.add(icone);
      const nome = hudText(this, 0, -1, '', 2.3).setOrigin(lado > 0 ? 0 : 1, .5);
      botao.add(nome);
      const tamanho = hudText(this, 0, 0, legenda, 2.3);
      const extra = tamanho.width + 12;
      tamanho.destroy();
      const animacao = { t: 0 };
      const expandir = (t: number) => {
        this.tweens.killTweensOf(animacao);
        this.tweens.add({ targets: animacao, t, duration: 165, ease: 'Sine.easeInOut', onUpdate: () => {
          const w = 56 + Math.round(extra * animacao.t);
          botao.setX(borda + lado * w / 2).setSize(w, 56);
          botao.input!.hitArea.setTo(0, 0, w, 56);
          desenharPlacaArcade(placa, w, 56, 3, true, -28);
          icone.x = lado * (28 - w / 2);
          nome.setX(icone.x + lado * 22).setText(legenda.slice(0, Math.round(legenda.length * animacao.t)));
        } });
      };
      botao.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) expandir(1); });
      botao.on('pointerout', () => expandir(0));
    };
    atalho(-1, 'LOJA', loja);
    atalho(1, 'COMO JOGAR', ajuda);
    hudText(this, centro, 433, toque ? 'ARRASTE ▲ PARA PULAR  /  ▼ PARA ABAIXAR' : 'ESPAÇO INICIA   W / ▲ PULA   S / ▼ ABAIXA', 1.65).setOrigin(.5);
    const kb = this.input.keyboard!;
    kb.addCapture([Phaser.Input.Keyboard.KeyCodes.SPACE]);
    const teclado = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (this.guia) {
        if (e.code === 'Escape' || (this.guia.name === 'guia' && (e.code === 'KeyH' || e.key === '?'))) fechar();
        return;
      }
      if (e.key === '?' || e.code === 'KeyH') ajuda();
      else if (e.code === 'KeyL') loja();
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

  private async start(force = false): Promise<void> {
    if (this.starting || (this.guia && !force) || (!force && this.time.now - this.openedAt < ACCEPT_AFTER_MS)) return;
    this.starting = true;
    iniciarTrilha(this.game);
    try { this.registry.set('carteira', (await acessarCarteira()).carteira); }
    catch { this.registry.set('carteira', criarCarteira()); }
    if (!this.sys.isActive()) return;
    const entrada = this.entrada;
    this.entrada = undefined;
    this.scene.start('Play', entrada);
  }
}
