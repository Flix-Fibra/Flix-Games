import { carregarMinas } from '../minasNativa';
import { carregarResende } from '../resendeNativa';
import { paisagemEmCamadas } from '../theme';
import Phaser from 'phaser';
import type { HubToGame } from '@flix/game-sdk';
import { makeItemTextures } from '../art';
import { ORDEM_CHEFES, ACOES } from '../progressaoChefes';
import { preloadAudio } from '../audio';
import { carregarOrla, estadoPanoramico } from '../orla';
import { carregarFilmes, temFilme } from '../cenarioEmVideo';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { ajustarCamera } from '../camera';
import { versionarFila } from '../recursosVersionados';
import { ARO_ARENA, prepararPortais } from '../portalVitoria';
import { ENEMIES, ENEMY_FRAME, GAME_H, GAME_W, IMAGES, PORTAL, SCENES } from '../theme';

const INIT_TIMEOUT_MS = 1500;

/** Carrega o cenário, gera as texturas por código e espera o `init` do hub por até 1,5 s (nunca trava esperando). */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    versionarFila(this.load);
    // Tela de carregamento no estilo dos jogos Flix: fundo azul-escuro, texto pixel e barra em 10 gomos vermelhos
    ajustarCamera(this); // a câmera já com o zoom certo (antes o carregamento aparecia num canto da tela)
    this.cameras.main.setBackgroundColor(0x0a1640);
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    hudText(this, cx, cy - 46, 'FLIX RUNNER', 4).setOrigin(0.5).setTint(0xf6e7c1);
    hudText(this, cx, cy + 46, 'CARREGANDO...', 2).setOrigin(0.5);
    const GOMOS = 10;
    const gw = 22;
    const gap = 5;
    const bw = GOMOS * gw + (GOMOS - 1) * gap;
    const g = this.add.graphics();
    const desenhar = (v: number) => {
      const cheios = Math.round(v * GOMOS);
      g.clear();
      g.fillStyle(0x0b1530, 1).fillRect(cx - bw / 2 - 5, cy - 14, bw + 10, 28);
      for (let i = 0; i < GOMOS; i++) {
        const x = cx - bw / 2 + i * (gw + gap);
        g.fillStyle(i < cheios ? 0xd4142c : 0x2a3550, 1).fillRect(x, cy - 9, gw, 18);
        if (i < cheios) g.fillStyle(0xf0606f, 1).fillRect(x, cy - 9, gw, 4); // brilho em cima do gomo
      }
    };
    desenhar(0);
    this.load.on('progress', desenhar);
    preloadAudio(this);
    for (const [key, file] of IMAGES) this.load.image(key, `img/${file}`);
    const estaticos = SCENES.filter(s => !paisagemEmCamadas(s.key.slice(4)) && !temFilme(s.key.slice(4)) && !estadoPanoramico(s.key));
    for (const s of estaticos) {
      this.load.image(s.key, 'img/' + s.file);
      this.load.image(s.key + '_ceu', 'img/' + s.file.replace('.webp', '-ceu.webp'));
    }
    if (estaticos.length) {
      this.load.image('torre', 'img/torre.png');
      this.load.image('ponte', 'img/ponte.png');
    }
    for (const e of ENEMIES) {
      this.load.spritesheet(e.key, `img/${e.file}`, { frameWidth: ENEMY_FRAME, frameHeight: ENEMY_FRAME });
    }
    for (const chefe of ORDEM_CHEFES) {
      this.load.image('pose_' + chefe, 'img/chefes/' + chefe + '.webp');
      for (const acao of ACOES) {
        const key = chefe + '-' + acao;
        this.load.atlas(key, 'img/chefes/' + key + '.webp', 'img/chefes/' + key + '.json');
      }
    }
    const ring = PORTAL.girando;
    this.load.spritesheet('moeda-giro', 'img/loja/moeda-giro.png', { frameWidth: 104, frameHeight: 104 });
    this.load.spritesheet(ring.key, `img/${ring.file}`, { frameWidth: ring.w, frameHeight: ring.h });
    this.load.spritesheet('pl_soco', 'img/personagem/soco.png', { frameWidth: 288, frameHeight: 256 });
    this.load.spritesheet('pl_duelo', 'img/personagem/duelo.png', { frameWidth: 200, frameHeight: 256 });
    this.load.spritesheet('pl_dano', 'img/personagem/dano.png', { frameWidth: 224, frameHeight: 256 });
    this.load.spritesheet('tchau', 'img/portal/tchau.png', { frameWidth: 202, frameHeight: 202 });
    const poses = new URL('../../../../assets/jogos/flix-runner/portal/poses_julia.png', import.meta.url);
    this.load.spritesheet('poses_portal', poses.href, { frameWidth: 202, frameHeight: 202 });
    for (const nome of new Set(SCENES.map(cenario => cenario.letreiro))) {
      this.load.image('letreiro_' + nome, 'img/letreiros/' + nome + '.png');
    }
    carregarOrla(this);
    carregarFilmes(this);
    carregarMinas(this);
    carregarResende(this);
  }

  create(): void {
    makeItemTextures(this);
    prepararPortais(this);
    // Abertura e movimento contínuo do aro.
    const P = PORTAL;
    const anim = (key: string, sheet: string, de: number, ate: number, fps: number, repeat = 0) => {
      if (!this.anims.exists(key)) this.anims.create({ key, frames: this.anims.generateFrameNumbers(sheet, { start: de, end: ate }), frameRate: fps, repeat });
    };
    anim('portal_abre', P.girando.key, P.girando.abrir[0], P.girando.abrir[1], P.girando.fps);
    anim('portal_gira', P.girando.key, P.girando.girar[0], P.girando.girar[1], P.girando.fps, -1);
    anim('portal_arena_abre', ARO_ARENA, P.girando.abrir[0], P.girando.abrir[1], P.girando.fps);
    anim('portal_arena_gira', ARO_ARENA, P.girando.girar[0], P.girando.girar[1], P.girando.fps, -1);
    anim('giro-da-moeda', 'moeda-giro', 0, 15, 12.5, -1);
    // Animação de cada inimigo (4 quadros em loop, no ritmo do GIF original)
    for (const e of ENEMIES) {
      if (!this.anims.exists(e.key)) {
        this.anims.create({ key: e.key, frames: this.anims.generateFrameNumbers(e.key, { start: 0, end: 3 }), frameRate: e.fps, repeat: -1 });
      }
    }

    const existing = this.registry.get('hubInit') as Extract<HubToGame, { type: 'init' }> | undefined;
    if (existing) {
      this.scene.start('Menu');
      return;
    }
    let done = false;
    const complete = () => {
      if (done) return;
      done = true;
      this.scene.start('Menu');
    };
    this.game.events.once('hub-init', complete);
    this.time.delayedCall(INIT_TIMEOUT_MS, complete);
  }

}
