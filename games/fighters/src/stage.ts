import type Phaser from 'phaser';

const assets = import.meta.env.BASE_URL + 'art/stage/';

export function preloadStage(scene: Phaser.Scene) {
  scene.load.image('aurora-painting', assets + 'aurora.webp');
  scene.load.svg('aurora-platform', assets + 'platform.svg');
}

/** The skyline and platform lip move at different rates as the duel moves sideways. */
export function createStage(scene: Phaser.Scene): (shift: number) => void {
  const backdrop = scene.add.image(480, 270, 'aurora-painting').setDisplaySize(984, 554).setDepth(-20);
  const platform = scene.add.image(480, 535, 'aurora-platform').setDepth(-19);
  return (shift: number) => {
    const drift = Math.max(-320, Math.min(320, shift));
    backdrop.x = 480 - drift * 0.026;
    platform.x = 480 - drift * 0.085;
  };
}
