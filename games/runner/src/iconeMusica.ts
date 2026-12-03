import type Phaser from 'phaser';

// Duas colcheias ligadas. A cabeça mais baixa fica à esquerda.
const NOTAS = [
  [-4, -7, 6, 5], [2, -9, 8, 5],
  [-4, -3, 3, 10], [7, -5, 3, 8],
  [-9, 4, 8, 5], [-11, 6, 8, 4],
  [2, 0, 8, 5], [0, 2, 8, 4],
] as const;

export function desenharIconeMusica(g: Phaser.GameObjects.Graphics, ligada: boolean): void {
  const contorno = 0x07172b;
  g.clear().fillStyle(contorno);
  for (const [x, y, w, h] of NOTAS) g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle(ligada ? 0x62caff : 0x8c9bb0);
  for (const [x, y, w, h] of NOTAS) g.fillRect(x, y, w, h);

  g.fillStyle(ligada ? 0xe2f7ff : 0xc7d0dc);
  g.fillRect(-4, -7, 6, 2).fillRect(2, -9, 8, 2);
  g.fillRect(-9, 4, 4, 2).fillRect(2, 0, 4, 2);
  g.fillStyle(ligada ? 0x1269b2 : 0x55647b);
  g.fillRect(-11, 8, 8, 2).fillRect(0, 4, 8, 2);

  if (!ligada) {
    g.fillStyle(contorno);
    for (let p = -10; p < 10; p += 2) g.fillRect(p - 1, p - 1, 6, 6);
    g.fillStyle(0xf0606f);
    for (let p = -10; p < 10; p += 2) g.fillRect(p, p, 4, 3);
  }
}
