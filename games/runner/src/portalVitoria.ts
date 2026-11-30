import Phaser from 'phaser';
import { PORTAL } from './theme';

const ARO = 'portal_vitoria_aro';
const LUZ = 'portal_vitoria_luz';
const ABRIR = 'portal_vitoria_abrir';
const GIRAR = 'portal_vitoria_girar';
const ESCALA = .56;
export const MARGEM_PORTAL_VITORIA = 84;

export function prepararPortalVitoria(cena: Phaser.Scene): void {
  const original = PORTAL.girando;
  if (!cena.textures.exists(ARO)) {
    // Reaproveita o metal, o pedestal e todos os quadros do vórtice da Flix.
    // O excesso de vermelho identifica a iluminação; as partes neutras retêm o detalhe.
    const origem = cena.textures.get(original.key);
    const ultimo = original.girar[1]!;
    const colunas = 8;
    const atlas = cena.textures.createCanvas(ARO, colunas * original.w, Math.ceil((ultimo + 1) / colunas) * original.h)!;
    const ctx = atlas.context;
    for (let i = 0; i <= ultimo; i++) {
      const frame = origem.get(i);
      ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        (i % colunas) * original.w, Math.floor(i / colunas) * original.h, original.w, original.h);
    }
    const imagem = ctx.getImageData(0, 0, atlas.width, atlas.height);
    const px = imagem.data;
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const vermelho = px[i]!;
      const verde = px[i + 1]!;
      const azul = px[i + 2]!;
      const energia = Math.max(0, vermelho - verde);
      px[i] = verde + energia * .77;
      px[i + 1] = verde + energia * .20;
      px[i + 2] = azul + energia * 1.32;
    }
    ctx.putImageData(imagem, 0, 0);
    atlas.refresh();
    cena.textures.addSpriteSheet(ARO, atlas, { frameWidth: original.w, frameHeight: original.h, endFrame: ultimo });
  }
  if (!cena.textures.exists(LUZ)) {
    const luz = cena.textures.createCanvas(LUZ, 128, 128)!;
    const gradiente = luz.context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradiente.addColorStop(0, 'rgba(245,218,255,.95)');
    gradiente.addColorStop(.20, 'rgba(209,143,255,.85)');
    gradiente.addColorStop(.51, 'rgba(160,73,255,.53)');
    gradiente.addColorStop(.77, 'rgba(126,40,255,.21)');
    gradiente.addColorStop(1, 'rgba(113,34,246,0)');
    luz.context.fillStyle = gradiente;
    luz.context.fillRect(0, 0, 128, 128);
    luz.refresh();
  }
  if (!cena.anims.exists(ABRIR)) {
    cena.anims.create({ key: ABRIR, frames: cena.anims.generateFrameNumbers(ARO,
      { start: original.abrir[0], end: original.abrir[1] }), frameRate: 18 });
    cena.anims.create({ key: GIRAR, frames: cena.anims.generateFrameNumbers(ARO,
      { start: original.girar[0], end: original.girar[1] }), frameRate: 13, repeat: -1 });
  }
}

/** Portal pós-chefe. A posição do contêiner é o centro da base do pedestal. */
export function criarPortalVitoria(cena: Phaser.Scene, x: number, y: number, depth: number): Phaser.GameObjects.Container {
  const original = PORTAL.girando;
  const portal = cena.add.container(x, y).setDepth(depth);
  const halo = cena.add.image(0, -76, LUZ).setDisplaySize(169, 207);
  const reflexo = cena.add.image(0, -2, LUZ).setDisplaySize(133, 17);
  const aro = cena.add.sprite(0, 0, ARO, 0).setOrigin(original.portalX / original.w, original.base / original.h)
    .setScale(ESCALA).play(ABRIR).chain(GIRAR);
  const nucleo = cena.add.image(0, -73, LUZ).setDisplaySize(37, 54).setBlendMode(Phaser.BlendModes.ADD);
  const faiscas = cena.add.graphics();
  portal.add([halo, reflexo, aro, nucleo, faiscas]);
  halo.setAlpha(0);
  reflexo.setAlpha(0);
  nucleo.setAlpha(0);
  let tempo = 0;
  const animarLuz = (_agora: number, delta: number) => {
    tempo += Math.min(delta, 80) / 1000;
    const abertura = Math.min(1, tempo * 2);
    const pulso = .5 + .5 * Math.sin(tempo * 3.2);
    halo.setAlpha(abertura * (.72 + .16 * pulso));
    reflexo.setAlpha(abertura * (.59 + .20 * pulso));
    nucleo.setAlpha(abertura * (.26 + .18 * pulso));
    faiscas.clear();
    // Faíscas curtas sobem dos encaixes laterais e se recolhem para a boca do portal.
    for (let i = 0; i < 8; i++) {
      const u = (tempo * .67 + i * .373) % 1;
      const lado = i % 2 ? -1 : 1;
      const fx = Math.round(lado * (43 + Math.sin(u * Math.PI) * 12 - u * 14));
      const fy = Math.round(-13 - u * 112 - (i % 3) * 12);
      const brilho = Math.sin(u * Math.PI) * abertura;
      faiscas.fillStyle(0xaa6bff, brilho * .70).fillRect(fx - 1, fy + 1, 3, 4);
      faiscas.fillStyle(0xf6dcff, brilho).fillRect(fx, fy, 2, 2);
    }
  };
  cena.events.on(Phaser.Scenes.Events.UPDATE, animarLuz);
  portal.once(Phaser.GameObjects.Events.DESTROY, () => cena.events.off(Phaser.Scenes.Events.UPDATE, animarLuz));
  return portal;
}
