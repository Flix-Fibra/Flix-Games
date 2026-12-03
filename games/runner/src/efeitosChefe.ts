import Phaser from 'phaser';
import { RENDER } from './camera';
import { MARGEM_PORTAL_VITORIA } from './portalVitoria';
import { GAME_H, GAME_W, GROUND_Y, SPRITE_ANCHOR, SPRITE_SCALE } from './theme';

type Grafico = Phaser.GameObjects.Graphics;
const TAU = 2 * Math.PI;
const clamp = (x: number) => Phaser.Math.Clamp(x, 0, 1);
const ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const AZUIS = [0x173294, 0x2759e2, 0x2489ff, 0x43baff, 0x9be8ff];

interface Pixel { x:number; y:number; vx:number; vy:number; cor:number; atraso:number; tamanho:number }

function silhueta(sprite: Phaser.GameObjects.Sprite): Pixel[] {
  const f=sprite.frame, grid=36;
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=grid;
  const ctx=canvas.getContext('2d')!;
  ctx.drawImage(f.source.image as CanvasImageSource,f.cutX,f.cutY,f.cutWidth,f.cutHeight,0,0,grid,grid);
  const data=ctx.getImageData(0,0,grid,grid).data;
  const size=sprite.displayWidth/grid, pixels:Pixel[]=[];
  for(let row=0;row<grid;row++) for(let col=0;col<grid;col++) {
    const i=(row*grid+col)*4;
    if(data[i+3]!<90) continue;
    const u=(sprite.flipX ? grid-col-.5 : col+.5)/grid, v=(row+.5)/grid;
    const noise=(Math.sin(i*1.756+3)*43758.5453)%1;
    const brilho=(data[i]!*.3+data[i+1]!*.59+data[i+2]!*.11)/255;
    const tom=Phaser.Math.Clamp(Math.floor(brilho*4.8 + Math.abs(noise)*1.6),0,4);
    pixels.push({x:sprite.x+(u-sprite.originX)*sprite.displayWidth,y:sprite.y+(v-sprite.originY)*sprite.displayHeight,
      vx:25+u*90+noise*115,vy:(v-.62)*167-40-100*Math.abs(noise),
      cor:AZUIS[tom]!,atraso:u*.24+.055*Math.abs(noise),tamanho:size});
  }
  return pixels;
}

const ORIGEM_SOCO = { x: 124, y: 244 };
const PUNHO_CARGA = { x: 74, y: 158 };
const PUNHO_IMPACTO = { x: 249, y: 125 };
const CONTATO = 1.12;
const FIM_DA_GUARDA = 1.92;
const RETOMADA = .58;

function carregarPunho(g: Grafico, x: number, y: number, t: number): void {
  const intensidade = ease(t / .28);
  for (let i = 0; i < 7; i++) {
    const u = (t * 1.8 + i / 7) % 1;
    const a = i * 2.4 + t;
    const r = 7 + (1 - u) * 17;
    g.fillStyle(i % 2 ? 0xffb942 : 0xfff1c5, u * intensidade)
      .fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 2, 2);
  }
}

export class GolpeFinal {
  private readonly pixels: Pixel[];
  private readonly inicioX: number;
  private readonly inicioY: number;
  private readonly altura: number;
  private readonly contatoX: number;
  private readonly contatoY: number;
  private readonly chefeX: number;
  private acertou = false;

  constructor(julya: Phaser.GameObjects.Image, chefe: Phaser.GameObjects.Sprite, aereo: boolean,
    private readonly final: boolean, private readonly topoDoPainel: number) {
    this.inicioX = julya.x;
    this.inicioY = julya.y;
    this.chefeX = chefe.x;
    this.altura = aereo ? 61 : 0;
    chefe.anims.pause();
    chefe.setAngle(0).clearTint();
    this.pixels = silhueta(chefe);
    this.contatoY = GROUND_Y - this.altura + (PUNHO_IMPACTO.y - ORIGEM_SOCO.y) * SPRITE_SCALE;
    // Procura a borda do corpo na altura da mão, inclusive em sprites espelhados.
    const borda = this.pixels.filter(p => Math.abs(p.y - this.contatoY) <= p.tamanho);
    this.contatoX = borda.length ? Math.min(...borda.map(p => p.x)) + 3 : chefe.x - chefe.displayWidth * .25;
  }

  desenhar(tempo: number, g: Grafico, julya: Phaser.GameObjects.Image, sombra: Phaser.GameObjects.Ellipse,
    chefe: Phaser.GameObjects.Sprite, sombraChefe: Phaser.GameObjects.Ellipse, som: () => void): boolean {
    const base = this.contatoX - (PUNHO_IMPACTO.x - ORIGEM_SOCO.x) * SPRITE_SCALE;
    const duracaoAvanco = Phaser.Math.Clamp((base - this.inicioX) / 920, .46, .88);
    // Prolonga a corrida de aproximação em arenas largas e preserva a cadência do soco.
    const t = tempo < duracaoAvanco ? tempo * .46 / duracaoAvanco : tempo - duracaoAvanco + .46;
    const avanco = ease(t / .46);
    const transferencia = ease((t - .95) / (CONTATO - .95));
    const corrida = clamp((t - FIM_DA_GUARDA) / RETOMADA);
    const passo = Math.max(0, Math.min(60, GAME_W - MARGEM_PORTAL_VITORIA - 72 - base));
    const inicioRecuo = CONTATO + .29;
    const duracaoRecuo = duracaoAvanco + .12;
    const recuo = this.final ? 0 : clamp((t - inicioRecuo) / duracaoRecuo);
    const ataqueX = Phaser.Math.Linear(this.inicioX, base - 13, avanco) + 13 * transferencia;
    const x = this.final ? ataqueX + passo * corrida * corrida : Phaser.Math.Linear(ataqueX, this.inicioX, ease(recuo));
    const aterrissagem = this.final ? ease(corrida) : ease(recuo);
    const y = Phaser.Math.Linear(this.inicioY, GROUND_Y - this.altura, avanco)
      - 12 * Math.sin(Math.PI * avanco) + this.altura * aterrissagem - 55 * Math.sin(Math.PI * recuo);
    const abreCamera = this.final ? ease((t - 1.62) / .86) : ease(recuo);
    const foco = ease((t - .1) / .80) * (1 - abreCamera);
    const zoom = 1 + .55 * foco;
    const raioX = GAME_W / (2 * zoom), raioY = GAME_H / (2 * zoom);
    const cx = Phaser.Math.Clamp((x + chefe.x) / 2, raioX, GAME_W - raioX);
    const cy = Phaser.Math.Clamp(Math.min(this.contatoY, this.topoDoPainel - 4 + raioY), raioY, GAME_H - raioY);
    julya.scene.cameras.main.setZoom(RENDER * zoom).centerOn(cx, cy);

    if (!this.final && recuo > 0 && recuo < 1) {
      const pose = recuo < .5 ? 'jump' : 'fall';
      julya.setTexture('pl_' + pose).setOrigin(SPRITE_ANCHOR[pose] ?? .5, 1).setFlipX(false);
    } else if (t < .27 || (this.final ? t >= FIM_DA_GUARDA : recuo === 1)) {
      const pose = 'run_' + Math.floor(tempo * 13) % 4;
      julya.setTexture('pl_' + pose).setOrigin(SPRITE_ANCHOR[pose] ?? .5, 1)
        .setFlipX(false);
    } else {
      const frame = t < .4 ? 0 : t < .56 ? 1 : t < .97 ? 2 : t < CONTATO ? 3 : t < (this.final ? 1.45 : 1.32) ? 4 : 5;
      julya.setTexture('pl_soco', frame).setOrigin(ORIGEM_SOCO.x / 288, ORIGEM_SOCO.y / 256).setFlipX(false);
      if (frame === 2) carregarPunho(g, x + (PUNHO_CARGA.x - ORIGEM_SOCO.x) * SPRITE_SCALE,
        y + (PUNHO_CARGA.y - ORIGEM_SOCO.y) * SPRITE_SCALE, t - .56);
    }
    julya.setPosition(x, y).setScale(SPRITE_SCALE).setAngle(0).setDepth(13);
    sombra.setX(x);
    if (t < CONTATO) return false;
    const d = t - CONTATO;
    if (!this.acertou) {
      this.acertou = true;
      chefe.setTintFill(0xb7edff);
      som();
    }
    if (this.final) {
      if (d >= .085) chefe.setVisible(false);
      sombraChefe.setAlpha(.32*(1-clamp(d/.7)));
    } else {
      const impacto = Math.sin(Math.PI * clamp(d / .32));
      chefe.setX(this.chefeX + impacto * 12).setAngle(impacto * 5);
      if (d >= .085) chefe.clearTint();
    }
    for(const p of (chefe.visible ? [] : this.pixels)) {
      const u=Math.max(0,d-.10-p.atraso), alpha=1-clamp((u-.22)/.65);
      if(alpha<=0) continue;
      const w=p.tamanho*(.35+.65*alpha);
      g.fillStyle(p.cor,alpha).fillRect(Math.round(p.x+p.vx*u-w/2),Math.round(p.y+p.vy*u+80*u*u-w/2),w+.4,w+.4);
    }
    const ix = this.contatoX, iy = this.contatoY;
    if(d<.33) {
      const u=d/.33;
      g.lineStyle(3,0xffedac,1-u).strokeCircle(ix,iy,7+u*36);
      for(let i=0;i<9;i++) {
        const a=i*TAU/9,r=10+u*21, e=r+(1-u)*(i%2?19:31);
        g.lineStyle(4, i%2?0xffce56:0xfff4d2,1-u).lineBetween(ix+Math.cos(a)*r,iy+Math.sin(a)*r,ix+Math.cos(a)*e,iy+Math.sin(a)*e);
      }
    }
    return this.final ? t >= FIM_DA_GUARDA + RETOMADA : recuo === 1;
  }
}
