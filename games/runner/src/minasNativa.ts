import Phaser from 'phaser';
import mapa from './minasHD.json';
import { GAME_H, GAME_W, GROUND_Y, extensaoDaCorrida } from './theme';

const dir = 'img/minas-hd/';
const andorinhas = [[345,116,28,1],[365,126,28,2],[1600,106,-19,1],[2610,101,27,2],[2640,112,25,4]] as const;
const abelhas = [[820,410],[837,431],[2746,398]] as const;
const ondas = [
  {key:'mg-rio', x:205, y:524, w:147, h:70},
  {key:'mg-fonte', x:3246, y:465, w:98, h:87}
];

export function carregarMinas(scene: Phaser.Scene) {
  for (const camada of Object.values(mapa.layers)) {
    for (const {key} of camada) scene.load.image(key, dir + key + '.webp');
  }
  for (const {key,w,h} of ondas) scene.load.spritesheet(key, dir + key + '.webp', {frameWidth:w,frameHeight:h});
}

export class MinasNativa {
  readonly estado = 'mg';
  private grupo: Phaser.GameObjects.Container;
  private partes: {imagem:Phaser.GameObjects.Image,x:number,camada:'ceu'|'cidade'|'piso'}[] = [];
  private agua: Phaser.GameObjects.Image[] = [];
  private fauna: Phaser.GameObjects.Graphics;
  private progresso = 0;
  private distancia = 0;
  private escala = Math.max(GAME_W / 1280, GAME_H / 720);
  private esquerda = (GAME_W - 1280 * this.escala) / 2;
  private percurso = extensaoDaCorrida();

  constructor(private scene:Phaser.Scene, aguardar=false) {
    const z = this.escala;
    this.grupo = scene.add.container(0, GROUND_Y * (1 - 720*z/GAME_H)).setVisible(!aguardar);
    const trecho = (camada:'ceu'|'cidade'|'piso',key:string,x:number,y:number,espelho=false) => {
      const imagem=scene.add.image(0,y*z,key).setOrigin(0).setScale(z).setFlipX(espelho);
      this.grupo.add(imagem);
      this.partes.push({imagem,x,camada});
    };
    for (const camada of ['ceu','cidade'] as const) {
      for (const t of mapa.layers[camada]) trecho(camada,t.key,t.x,0);
    }
    for (const o of ondas) {
      const img=scene.add.image(0,o.y*z,o.key,0).setOrigin(0).setScale(z);
      this.grupo.add(img);
      this.agua.push(img);
    }
    // O piso de paralelepípedos continua além da praça. A reflexão casa os pixels da borda.
    const blocos=Math.ceil((this.percurso/z + 1300)/mapa.width);
    for(let i=0;i<blocos;i++) for(const t of mapa.layers.piso) {
      const espelho=i%2===1;
      const x=i*mapa.width+(espelho ? mapa.width-t.x-t.width : t.x);
      trecho('piso',t.key,x,626,espelho);
    }
    this.fauna=scene.add.graphics();
    this.grupo.add(this.fauna);
    this.posicionar(0,0,false);
  }

  posicionar(progresso:number,_velocidade:number,_correndo:boolean) {
    this.progresso=progresso;
    this.distancia=progresso*this.percurso;
    const z=this.escala, t=this.scene.time.now/1000;
    const cidade=10+(mapa.width-1280-24)*progresso;
    const ceu=22+cidade*.68+8*Math.sin(t*.085);
    const piso=10+this.distancia/z;
    for (const {imagem,x,camada} of this.partes) {
      const offset=camada==='ceu'?ceu:camada==='cidade'?cidade:piso;
      imagem.x=this.esquerda+(x-offset)*z;
      imagem.visible=imagem.x<GAME_W+1 && imagem.x+imagem.displayWidth>=-1;
    }
    ondas.forEach((o,i)=>{
      const img=this.agua[i]!;
      img.x=this.esquerda+(o.x-cidade)*z;
      img.visible=img.x<GAME_W && img.x+img.displayWidth>0;
      if(img.visible) img.setFrame(Math.floor(t*(i===0?16:20))%24);
    });
    const g=this.fauna.clear();
    g.lineStyle(1.6*z,0x304358);
    for(const [ax,ay,dx,fase] of andorinhas) {
      const x=this.esquerda+(ax+dx*(this.progresso*22)-cidade)*z, y=(ay+Math.sin(t*1.2+fase)*4)*z;
      if(x < -10 || x > GAME_W+10) continue;
      const asa=(Math.sin(t*6.5+fase)*4-2)*z;
      g.beginPath().moveTo(x-8*z,y+asa).lineTo(x-3*z,y-z).lineTo(x,y+z).lineTo(x+4*z,y-z).lineTo(x+8*z,y+asa).strokePath();
    }
    for(const [i,[ax,ay]] of abelhas.entries()) {
      const x=this.esquerda+(ax+Math.sin(t*.9+i)*23-cidade)*z, y=(ay+Math.sin(t*1.7+i)*10)*z;
      if(x>=0 && x<GAME_W) g.fillStyle(0xeeb540).fillEllipse(x,y,5*z,3*z);
    }
  }
  deslocamentoDoPiso(referencia:0|1) { return referencia*this.percurso-this.distancia; }
  animarPortal(_lado:'inicio'|'fim',_dt:number) { this.posicionar(this.progresso,0,false); }
  exibirEntrada() { this.grupo.setVisible(true); }
  pausar() {}
  destroy() { this.grupo.destroy(true); }
}
