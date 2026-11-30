import type Phaser from 'phaser';
import { GROUND_Y } from './theme';

// Posições relativas à ilustração recortada, em milésimos. Cada sombra acompanha
// um apoio da pose (mão, quadril, joelho ou tênis). O besouro também pisa no chão.
type Apoio = [x: number, y: number, largura: number];
const poses: Record<string, { fim: number; apoios: Apoio[] }> = {
  'porteiro-404': { fim: 1000, apoios: [[682, 924, 110], [936, 920, 114]] },
  'caranguejo-submarino': { fim: 1000, apoios: [[69, 903, 80], [239, 968, 189], [552, 973, 103], [697, 925, 82], [909, 926, 117]] },
  'rei-do-ping': { fim: 1000, apoios: [[123, 976, 185], [469, 965, 230], [824, 915, 140], [941, 918, 86]] },
  'regente-da-estatica': { fim: 1000, apoios: [[87, 891, 82], [322, 967, 188], [847, 961, 178]] },
  'escavadeira-cega': { fim: 1010, apoios: [[110, 867, 84], [385, 956, 171], [795, 713, 288]] },
  'julya-de-cache': { fim: 720, apoios: [[119, 962, 104], [436, 974, 271]] },
  en_fibra_fera: { fim: 1000, apoios: [[66, 970, 120], [353, 981, 198], [600, 929, 100], [951, 953, 80]] },
  en_sombra_do_sinal: { fim: 945, apoios: [[128, 979, 100], [460, 993, 230], [837, 951, 130]] },
  en_enxame_de_spam: { fim: 1000, apoios: [[131, 917, 100], [436, 986, 230], [595, 993, 110], [951, 984, 82]] },
  en_ladrao_de_dados: { fim: 1000, apoios: [[126, 992, 104], [445, 986, 190], [942, 985, 104]] },
  en_virus_invasor: { fim: 1000, apoios: [[63, 975, 100], [385, 975, 138], [699, 954, 253], [939, 965, 100]] },
  en_escorpiao_sabotador: { fim: 658, apoios: [[60, 986, 95], [179, 890, 175], [409, 899, 95], [586, 903, 105]] },
  en_lagao: { fim: 790, apoios: [[100, 965, 120], [340, 962, 225], [484, 985, 112], [670, 985, 145]] },
  en_curto_circuito: { fim: 955, apoios: [[116, 933, 114], [440, 916, 177], [640, 970, 156], [820, 931, 150]] },
  en_rompe_fibra: { fim: 1020, apoios: [[90, 877, 105], [300, 874, 173], [480, 979, 140], [866, 863, 230]] },
  en_pacote_corrompido: { fim: 645, apoios: [[73, 977, 118], [202, 981, 185], [364, 979, 172], [508, 976, 115]] },
};

export function apoiarDerrota(scene: Phaser.Scene, arte: Phaser.GameObjects.Image, inimigo: string): void {
  const pose = poses[inimigo];
  if (!pose) return;
  arte.y = GROUND_Y - arte.displayHeight / 2;
  const origem = arte.getTopLeft();
  const piso = scene.add.graphics().setPosition(origem.x, origem.y)
    .setScale(arte.displayWidth / 1000, arte.displayHeight / 1000);
  const largura = pose.fim;
  const pontos = [
    [0, 950], [.08, 898], [.24, 865], [.49, 845], [.77, 843], [.94, 861],
    [1, 904], [.97, 954], [.87, 988], [.65, 1010], [.40, 1026], [.15, 1012], [.03, 989],
  ].map(([x, y]) => ({ x: x! * largura, y: y! }));
  piso.fillStyle(0x25344a, .95).fillPoints(pontos, true);
  piso.fillStyle(0x415064, 1).fillPoints(pontos.map(p => ({ x: p.x, y: p.y - 9 })), true);
  // Juntas curtas entre as pedras, com uma borda de luz sobre o pavimento.
  for (const [x, y, tamanho] of [[.08, 951, .14], [.29, 888, .12], [.54, 997, .13], [.77, 908, .15], [.25, 1000, .08]] as const) {
    const a = x * largura;
    const b = a + tamanho * largura;
    piso.lineStyle(4, 0x2e3e52).lineBetween(a, y, b, y - 7);
    piso.lineStyle(2, 0x637084).lineBetween(a, y + 3, b, y - 4);
  }
  for (const [x, y, w] of pose.apoios) {
    piso.fillStyle(0x172031, .45).fillEllipse(x, y, w * 1.2, 25);
    piso.fillStyle(0x101725, .75).fillEllipse(x, y - 2, w, 14);
  }
  const painel = arte.parentContainer;
  painel.addAt(piso, painel.getIndex(arte));
}
