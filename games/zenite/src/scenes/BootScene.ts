import Phaser from 'phaser';
import art from '../art.json';

const PECAS = ['porta-fechada', 'porta-aberta', 'save-off', 'save-on', 'rachada', 'item-lampada', 'item-cura', 'item-nucleo',
  'item-pulso', 'parede', 'borda', 'plataforma', 'escada', 'fio', 'logo', 'parede2', 'borda2', 'plataforma2', 'escada2',
  'fio2', 'arco', 'alavanca-off', 'alavanca-on', 'alcapao', 'gancho', 'gancho-aceso', 'item-gancho',
  'parede3', 'borda3', 'plataforma3', 'escada3', 'fio3', 'relogio-a', 'relogio-a-aviso', 'relogio-a-off', 'relogio-b',
  'relogio-b-aviso', 'relogio-b-off', 'nucleo', 'bola', 'item-repique', 'item-fragmento',
  'parede4', 'borda4', 'plataforma4', 'escada4', 'fio4', 'painel-k', 'cata-vento', 'item-impulso', 'raio',
  'parede5', 'borda5', 'plataforma5', 'escada5'];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const barra = this.add.rectangle(240, 270, 4, 8, 0x38e8ff).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => barra.setSize(480 * p, 8).setX(240));
    for (const [nome, q] of Object.entries(art)) {
      this.load.spritesheet(nome, `img/${nome}.png`, { frameWidth: q.w, frameHeight: q.h });
    }
    this.load.spritesheet('iara-combate', 'img/iara-combate.png', { frameWidth: 160, frameHeight: 88 });
    this.load.spritesheet('iara-aerea', 'img/iara-aerea.png', { frameWidth: 160, frameHeight: 88 });
    for (const nome of PECAS) this.load.image(nome, `img/${nome}.png`);
    this.load.image('fundo', 'img/fundo.jpg');
    this.load.image('fundo2', 'img/fundo2.jpg');
    this.load.image('fundo3', 'img/fundo3.jpg');
    this.load.image('fundo4', 'img/fundo4.jpg');
    this.load.image('fundo5', 'img/fundo5.jpg');
  }

  create(): void {
    // parede: 4 x 4 pedaços de um tile (32 px de textura); a borda de cima em 4 pedaços (um conjunto por fase)
    for (const f of ['', '2', '3', '4', '5']) {
      const parede = this.textures.get(`parede${f}`);
      for (let i = 0; i < 16; i++) parede.add(i, 0, (i % 4) * 32, Math.floor(i / 4) * 32, 32, 32);
      const borda = this.textures.get(`borda${f}`);
      for (let i = 0; i < 4; i++) borda.add(i, 0, i * 32, 0, 32, 14);
      const escada = this.textures.get(`escada${f}`);
      for (let i = 0; i < 2; i++) escada.add(i, 0, 0, i * 32, 32, 32);
    }

    // cubo de ajuda: bloco holográfico com '?' em pixel art (2 px de textura por pixel do mundo)
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x0a1424, 1).fillRect(0, 0, 28, 28);
    g.fillStyle(0x7ff6ff, 1).fillRect(1, 1, 26, 26);
    g.fillStyle(0x12304a, 1).fillRect(3, 3, 22, 22);
    g.fillStyle(0x24557a, 1).fillRect(3, 3, 22, 3);
    g.fillStyle(0x081a2a, 1).fillRect(3, 22, 22, 3);
    const interrogacao = ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'];
    interrogacao.forEach((linha, l) => [...linha].forEach((c, k) => {
      if (c !== '#') return;
      g.fillStyle(0x38e8ff, 1).fillRect(7 + k * 3, 4 + l * 3, 3, 3);
      g.fillStyle(0xffffff, 1).fillRect(6 + k * 3, 3 + l * 3, 3, 3);
    }));
    g.generateTexture('ajuda', 28, 28);
    // Alternador: disco metade vermelho, metade azul, com as setas de troca
    g.clear();
    g.fillStyle(0x0a1424, 1).fillCircle(14, 14, 14);
    g.fillStyle(0xff4d5e, 1).slice(14, 14, 12, Math.PI / 2, (Math.PI * 3) / 2, false).fillPath();
    g.fillStyle(0x4da6ff, 1).slice(14, 14, 12, -Math.PI / 2, Math.PI / 2, false).fillPath();
    g.fillStyle(0xffffff, 1).fillTriangle(9, 6, 15, 3, 15, 9).fillTriangle(19, 22, 13, 19, 13, 25);
    g.lineStyle(2, 0xffffff, 1).strokeCircle(14, 14, 12);
    g.generateTexture('item-alternador', 28, 28);
    g.destroy();

    const anima = (key: string, folha: keyof typeof art | 'iara-combate', taxa: number, repetir = -1, quadros?: number[]) => {
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(folha, quadros ? { frames: quadros } : {}),
        frameRate: taxa,
        repeat: repetir,
      });
    };
    anima('parada', 'iara-combate', 3, -1, [0, 1, 2, 3]);
    anima('corrida', 'iara-combate', 14, -1, [4, 5, 6, 7, 8, 9, 10, 11]);
    anima('escada', 'iara-escada', 8);
    anima('morte', 'iara-dano', 8, 0, [1, 2, 3, 4, 5, 6]);
    anima('faisca', 'faisca-anda', 9);
    anima('faisca-morre', 'faisca-morre', 14, 0);
    anima('drone', 'drone-voa', 8);
    anima('drone-morre', 'drone-morre', 10, 0);
    anima('rato', 'rato-corre', 10);
    anima('rato-morre', 'rato-morre', 10, 0);
    anima('bobina-morre', 'bobina-morre', 10, 0);
    anima('pacote', 'pacote-anda', 8);
    anima('pacote-morre', 'pacote-morre', 12, 0);
    anima('gaivota', 'gaivota-voa', 10);
    anima('gaivota-morre', 'gaivota-morre', 10, 0);
    anima('pararaios-morre', 'pararaios-morre', 8, 0);
    anima('eco', 'eco-anda', 12);
    anima('eco-morre', 'eco-morre', 10, 0);
    anima('polarizado-r', 'polarizado-r', 8);
    anima('polarizado-u', 'polarizado-u', 8);
    anima('polarizado-morre', 'polarizado-morre', 10, 0);
    for (const fx of ['fx-impacto', 'fx-estouro', 'fx-poeira', 'fx-pulso', 'fx-brilho'] as const) anima(fx, fx, 16, 0);

    this.scene.start('Title');
  }
}
