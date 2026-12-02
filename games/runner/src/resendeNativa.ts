import Phaser from 'phaser';
import mapa from './resendeHD.json';
import { GAME_H, GAME_W, GROUND_Y, extensaoDaCorrida } from './theme';

const aves = [[440,87,24,1], [462,73,24,4.2], [2650,87,-13,0], [2680,103,-13,2], [2694,88,-13,1]] as const;

export function carregarResende(scene: Phaser.Scene) {
  for (const camada of Object.values(mapa.layers)) {
    for (const {key} of camada) scene.load.image(key, 'img/resende-hd/' + key + '.webp');
  }
}

type Camada = 'piso' | 'margem' | 'agua';
type Parte = { imagem: Phaser.GameObjects.Image, x: number, y: number, camada: Camada };

export class ResendeNativa {
  readonly estado = 'resende';
  private grupo: Phaser.GameObjects.Container;
  private partes: Parte[] = [];
  private passaros: Phaser.GameObjects.Graphics;
  private progresso = 0;
  private readonly escala = Math.max(GAME_W / 1280, GAME_H / 720);
  private readonly esquerda = (GAME_W - 1280 * this.escala) / 2;
  private readonly percurso = extensaoDaCorrida();

  constructor(private scene: Phaser.Scene, aguardar=false) {
    this.grupo = scene.add.container(0, GROUND_Y * (1 - 720*this.escala/GAME_H)).setVisible(!aguardar);
    for (const {key,x} of mapa.layers.margem) this.adicionar(key, x, 0, 'margem');
    for (const {key,x} of mapa.layers.agua) {
      const textura = scene.textures.get(key);
      const fonte = textura.getSourceImage();
      for (let y=0; y<fonte.height; y+=16) {
        const nome = 'onda' + y;
        if (!textura.has(nome)) textura.add(nome, 0, 0, y, fonte.width, Math.min(16, fonte.height-y));
        this.adicionar(key, x, mapa.yAgua+y, 'agua', nome);
      }
    }
    this.passaros = scene.add.graphics();
    this.grupo.add(this.passaros);
    for (const {key,x} of mapa.layers.piso) this.adicionar(key, x, mapa.yPiso, 'piso');
    this.posicionar(0,0,false);
  }
  private adicionar(key:string, x:number, y:number, camada:Camada, frame?:string) {
    const imagem=this.scene.add.image(0,y*this.escala,key,frame).setOrigin(0).setScale(this.escala);
    this.grupo.add(imagem);
    this.partes.push({imagem,x,y,camada});
  }
  posicionar(progresso:number, _velocidade:number, _correndo:boolean) {
    this.progresso=progresso;
    const z=this.escala, t=this.scene.time.now/1000;
    const margem=(mapa.width-1280-5)*progresso;
    const piso=this.percurso*progresso;
    for (const {imagem,x,y,camada} of this.partes) {
      const deslocamento=camada==='piso' ? piso : margem*z;
      const onda=camada==='agua' ? Math.sin(t*2.3+y*.07)*1.25*z : 0;
      imagem.x=this.esquerda+x*z-deslocamento+onda;
      imagem.visible=imagem.x<GAME_W+1 && imagem.x+imagem.displayWidth>=-1;
    }
    const g=this.passaros.clear().lineStyle(1.6*z,0x32464d);
    for(const [bx,by,dx,fase] of aves) {
      const x=this.esquerda+(bx+dx*progresso*22-margem)*z;
      if(x < -10 || x > GAME_W+10) continue;
      const y=(by+3*Math.sin(t*.8+fase))*z, asa=3.1*Math.sin(t*5.2+fase)*z;
      g.beginPath().moveTo(x-7*z,y+asa).lineTo(x-3*z,y-z).lineTo(x,y+2*z).lineTo(x+3*z,y-z).lineTo(x+7*z,y+asa).strokePath();
    }
  }
  deslocamentoDoPiso(referencia:0|1) { return (referencia-this.progresso)*this.percurso; }
  animarPortal(_lado:'inicio'|'fim',_dt:number) { this.posicionar(this.progresso,0,false); }
  exibirEntrada() { this.grupo.setVisible(true); }
  pausar() {}
  destroy() { this.grupo.destroy(true); }
}
