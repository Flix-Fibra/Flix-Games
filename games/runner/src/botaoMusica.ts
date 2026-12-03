import type Phaser from 'phaser';
import { trilhaDoJogo } from './audio';
import { desenharIconeMusica } from './iconeMusica';
import { GAME_W, MARGEM_X } from './theme';

const AREA_TOQUE = 44;
export const ESPACO_MUSICA = AREA_TOQUE + 6;

export function criarBotaoMusica(scene: Phaser.Scene, y: number, depth: number): void {
  const trilha = trilhaDoJogo(scene.game);
  if (!trilha) return;
  const icone = scene.add.graphics();
  desenharIconeMusica(icone, trilha.habilitada);
  const botao = scene.add.container(GAME_W - MARGEM_X - AREA_TOQUE / 2, y, [icone])
    .setSize(AREA_TOQUE, AREA_TOQUE).setName('alternar-musica').setDepth(depth).setInteractive({ useHandCursor: true });
  botao.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, evento: Phaser.Types.Input.EventData) => {
    evento.stopPropagation();
    trilha.alternar();
    desenharIconeMusica(icone, trilha.habilitada);
  });
}
