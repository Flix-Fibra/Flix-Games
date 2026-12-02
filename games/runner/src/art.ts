import Phaser from 'phaser';

/** Efeitos da propulsão e do brilho dos coletáveis. */
export function makeItemTextures(scene: Phaser.Scene): void {
  // onda de wifi apontando para baixo: três arcos azuis concêntricos (suave, não pixelada)
  if (!scene.textures.exists('wifi_wave')) {
    const w = 120, h = 80;
    const t = scene.textures.createCanvas('wifi_wave', w, h);
    if (t) {
      const g = t.getContext();
      g.lineCap = 'round';
      const arc = (r: number, lw: number, col: string) => {
        g.strokeStyle = col; g.lineWidth = lw;
        g.beginPath(); g.arc(w / 2, 4, r, Math.PI * 0.18, Math.PI * 0.82); g.stroke();
      };
      for (const [r, a] of [[70, 0.55], [48, 0.8], [28, 1]] as const) {
        arc(r, 11, `rgba(18,110,235,${a})`);
        arc(r, 6, `rgba(120,200,255,${a})`);
        arc(r, 2.4, `rgba(235,248,255,${a})`);
      }
      t.refresh();
    }
  }
  if (!scene.textures.exists('glow')) {
    const t = scene.textures.createCanvas('glow', 128, 128);
    if (t) {
      const g = t.getContext();
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, 'rgba(120,200,255,0.9)');
      gr.addColorStop(1, 'rgba(120,200,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      t.refresh();
    }
  }
}
