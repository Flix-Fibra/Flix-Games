import Phaser from 'phaser';
import {
  ANDARES,
  AFUNDA,
  COLS,
  ENTRE_ANDARES,
  FUNDO_TRENO,
  LARG_PARTE,
  PARTES,
  TILE,
  andarY,
  colX,
  type Inimigo,
  type Jogo,
  type Peca,
} from './logic';
import { OX, TELA_H } from './tela';

/** O que a PlayScene pede ao desenho do cenário e dos personagens (2D em pixel art ou 3D). */
export interface Desenho {
  montarFase(j: Jogo): void;
  /** parado: contagem "PRONTO" na tela (o Noel não anda) */
  atualizar(j: Jogo, dt: number, parado: boolean): void;
  piscar(boneco: number): void;
  tremer(): void;
  destruir(): void;
}

const TEXTURA_PECA = ['peca-base', 'peca-tronco', 'peca-cachecol', 'peca-cabeca'];
const D = { fundo: 0, escada: 1, piso: 2, peca: 3, treno: 4, bonus: 5, inimigo: 6, noel: 7, nuvem: 8 };

/** Desenho em pixel art (Phaser), o visual original do jogo. */
export class Desenho2D implements Desenho {
  private mapaObjs: Phaser.GameObjects.GameObject[] = [];
  private fundo: Phaser.GameObjects.Image;
  private pecaSpr = new Map<number, Phaser.GameObjects.Image[]>();
  /** quanto cada parte já afundou no desenho (desliza até o valor da regra) */
  private pecaAfunda = new Map<number, number[]>();
  private trenos: Phaser.GameObjects.Image[] = [];
  /** boneco completo -> hora em que começou a piscar */
  private piscando = new Map<number, number>();
  private inimSpr: Phaser.GameObjects.Sprite[] = [];
  private gelo: Phaser.GameObjects.Image[] = [];
  private noel: Phaser.GameObjects.Sprite;
  private nuvemSpr: Phaser.GameObjects.Sprite[] = [];
  private bonusSpr: Phaser.GameObjects.Image;

  constructor(private cena: Phaser.Scene) {
    this.fundo = cena.add.image(OX + 320, TELA_H / 2, 'fundo-vila').setDepth(D.fundo);
    this.noel = cena.add.sprite(0, 0, 'noel-andar', 0).setOrigin(0.5, 1).setDepth(D.noel);
    this.bonusSpr = cena.add.image(0, 0, 'itens-bonus', 0).setOrigin(0.5, 1).setDepth(D.bonus).setVisible(false);
  }

  montarFase(j: Jogo): void {
    for (const o of this.mapaObjs) o.destroy();
    this.mapaObjs = [];
    for (const l of this.pecaSpr.values()) for (const s of l) s.destroy();
    this.pecaSpr.clear();
    this.pecaAfunda.clear();
    this.piscando.clear();
    this.trenos = [];
    for (const s of this.inimSpr) s.destroy();
    for (const s of this.gelo) s.destroy();
    this.inimSpr = [];
    this.gelo = [];

    const add = this.cena.add;
    const m = j.mapa;
    this.fundo.setTint(escurecer(j.nivel.tom, 0.55));
    for (let r = 0; r < ANDARES - 1; r++)
      for (let c = 0; c < COLS; c++)
        if (m.temEscada(r, c))
          this.mapaObjs.push(
            add
              .tileSprite(OX + colX(c), andarY(r) - 6, 30, ENTRE_ANDARES + 6, 'escada')
              .setOrigin(0.5, 0)
              .setDepth(D.escada),
          );
    for (let r = 0; r < ANDARES; r++) {
      let c = 0;
      while (c < COLS) {
        if (!m.temPiso(r, c)) {
          c++;
          continue;
        }
        const a = c;
        while (m.temPiso(r, c)) c++;
        this.mapaObjs.push(
          add
            .tileSprite(OX + a * TILE, andarY(r) - 7, (c - a) * TILE, 30, 'piso')
            .setOrigin(0, 0)
            .setDepth(D.piso),
        );
      }
    }
    for (const b of j.nivel.bonecos) {
      const t = add.image(OX + b.col * TILE + 64, FUNDO_TRENO - 16, 'treno').setOrigin(0.5, 0).setDepth(D.treno);
      this.trenos.push(t);
      this.mapaObjs.push(t);
    }
    for (const p of j.pecas)
      this.pecaSpr.set(
        p.id,
        Array.from({ length: PARTES }, (_, i) => add.image(0, 0, TEXTURA_PECA[p.tipo]!, `s${i}`).setOrigin(0.5, 1).setDepth(D.peca + p.tipo * 0.01)),
      );
    for (const e of j.inimigos) {
      this.inimSpr.push(add.sprite(0, 0, `${e.tipo}-andar`, 0).setOrigin(0.5, 1).setDepth(D.inimigo).setVisible(false));
      this.gelo.push(add.image(0, 0, 'congelado').setDepth(D.inimigo + 0.5).setVisible(false).setAlpha(0.9));
    }
  }

  piscar(boneco: number): void {
    this.piscando.set(boneco, this.cena.time.now);
  }

  tremer(): void {
    this.cena.cameras.main.shake(80, 0.002);
  }

  destruir(): void {
    /* os objetos somem junto com a cena */
  }

  atualizar(j: Jogo, dt: number, parado: boolean): void {
    for (const p of j.pecas) this.desenharPeca(j, p, dt);
    this.piscarTrenos(j);
    j.inimigos.forEach((e, i) => this.desenharInimigo(e, this.inimSpr[i]!, this.gelo[i]!));
    this.desenharNoel(j, parado);
    this.desenharNuvens(j);
    const b = j.bonus;
    this.bonusSpr.setVisible(!!b && (b.t > 2 || Math.floor(b.t * 8) % 2 === 0));
    if (b) this.bonusSpr.setFrame(b.tipo).setPosition(OX + b.x, b.y - 2 + Math.sin(j.tempo * 5) * 2);
  }

  /** trenó com boneco completo pisca em verde, devagar, por 3 s */
  private piscarTrenos(j: Jogo): void {
    for (const [b, t0] of this.piscando) {
      const t = (this.cena.time.now - t0) / 1000;
      const tintas = [this.trenos[b], ...j.pecas.filter((p) => p.boneco === b).flatMap((p) => this.pecaSpr.get(p.id) ?? [])];
      if (t >= 3) {
        for (const o of tintas) o?.clearTint();
        this.piscando.delete(b);
        continue;
      }
      const f = (1 - Math.cos(t * Math.PI * 2)) / 2; // 0 -> 1 -> 0 a cada segundo
      const cor = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(0xffffff),
        Phaser.Display.Color.ValueToColor(0x3dff6e),
        100,
        Math.round(f * 100),
      );
      const v = Phaser.Display.Color.GetColor(cor.r, cor.g, cor.b);
      for (const o of tintas) o?.setTint(v);
    }
  }

  private desenharPeca(j: Jogo, p: Peca, dt: number): void {
    const sprs = this.pecaSpr.get(p.id);
    if (!sprs) return;
    const quique = p.quique > 0 ? -Math.sin((p.quique / 0.18) * Math.PI) * 4 : 0;
    const balanca = p.estado === 'caindo' ? Math.sin(j.tempo * 30) : 0;
    let vis = this.pecaAfunda.get(p.id);
    if (!vis) this.pecaAfunda.set(p.id, (vis = Array<number>(PARTES).fill(0)));
    const k = Math.min(1, dt * 14); // desliza em ~0,15 s
    sprs.forEach((s, i) => {
      const alvo = p.estado === 'parada' && p.pisadas[i] ? AFUNDA : 0;
      vis[i]! += (alvo - vis[i]!) * k;
      if (Math.abs(alvo - vis[i]!) < 0.05) vis[i] = alvo;
      // ondinha na queda: as partes balançam em sequência
      const onda = p.estado === 'caindo' ? balanca * Math.sin(i * 0.8) * 1.5 : 0;
      s.setPosition(OX + p.x + i * LARG_PARTE + LARG_PARTE / 2, Math.round(p.y + vis[i]! + quique + onda));
    });
  }

  private desenharInimigo(e: Inimigo, s: Phaser.GameObjects.Sprite, gelo: Phaser.GameObjects.Image): void {
    gelo.setVisible(false);
    s.clearTint();
    if (e.estado === 'espera' || e.estado === 'fora') {
      s.setVisible(false);
      return;
    }
    s.setVisible(true).setPosition(OX + e.x, e.y);
    if (e.estado === 'amassado') {
      s.anims.stop();
      s.setTexture(`${e.tipo}-amassado`).setFlipX(e.dir === 'L');
      s.setAlpha(e.t < 0.4 ? e.t / 0.4 : 1);
      return;
    }
    s.setAlpha(1);
    const subindo = e.dir === 'U' || e.dir === 'D';
    const anim = `${e.tipo}-${subindo ? 'escada' : 'andar'}`;
    if (e.estado === 'anda') {
      if (s.anims.currentAnim?.key !== anim || !s.anims.isPlaying) s.play(anim);
    } else {
      s.anims.stop();
      if (s.texture.key !== `${e.tipo}-andar` && !subindo) s.setTexture(`${e.tipo}-andar`, 0);
    }
    s.setFlipX(!subindo && e.dir === 'L');
    if (e.estado === 'congelado') {
      s.setTint(0x9fdcff);
      gelo.setVisible(true).setPosition(OX + e.x, e.y - 21).setScale(e.t < 0.8 && Math.floor(e.t * 10) % 2 ? 0.8 : 0.9);
    }
  }

  private desenharNoel(j: Jogo, parado: boolean): void {
    const n = j.noel;
    const s = this.noel;
    s.setPosition(OX + n.x, n.y);
    if (j.estado === 'pego') {
      s.anims.stop();
      s.setTexture('noel-pego', j.tEstado > 1.2 ? 0 : 1).setFlipX(n.lado < 0);
      return;
    }
    if (j.estado === 'vitoria') {
      s.anims.stop();
      s.setTexture('noel-vitoria').setFlipX(false);
      return;
    }
    if (n.jogando > 0) {
      s.anims.stop();
      s.setTexture('noel-po', n.jogando > 0.25 ? 0 : 1).setFlipX(n.lado < 0);
      return;
    }
    if (n.naEscada && (n.olhar === 'U' || n.olhar === 'D')) {
      s.anims.stop();
      s.setTexture('noel-escada', Math.floor(n.passo / 12) % 2).setFlipX(false);
      return;
    }
    s.setFlipX(n.lado < 0);
    if (n.andando && !parado) {
      if (s.anims.currentAnim?.key !== 'noel-andar' || !s.anims.isPlaying) s.play('noel-andar');
    } else {
      s.anims.stop();
      s.setTexture('noel-andar', 0);
    }
  }

  private desenharNuvens(j: Jogo): void {
    const ns = j.nuvens;
    while (this.nuvemSpr.length < ns.length) this.nuvemSpr.push(this.cena.add.sprite(0, 0, 'po-magico', 0).setDepth(D.nuvem));
    this.nuvemSpr.forEach((s, i) => {
      const nv = ns[i];
      if (!nv) {
        s.setVisible(false);
        return;
      }
      const [x0, y0, x1, y1] = j.areaNuvem(nv);
      s.setVisible(true)
        .setPosition(OX + (x0 + x1) / 2, (y0 + y1) / 2)
        .setFrame(Math.min(3, Math.floor((nv.t / 0.45) * 4)))
        .setFlipX(nv.dir === 'L')
        .setAngle(nv.dir === 'U' ? -90 : nv.dir === 'D' ? 90 : 0)
        .setScale(1.3);
    });
  }
}

/** escurece uma cor (fator de 0 a 1) */
function escurecer(cor: number, f: number): number {
  const c = Phaser.Display.Color.IntegerToColor(cor);
  return Phaser.Display.Color.GetColor(Math.round(c.red * f), Math.round(c.green * f), Math.round(c.blue * f));
}
