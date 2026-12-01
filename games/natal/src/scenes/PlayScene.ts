import Phaser from 'phaser';
import type { HubBridge } from '@flix/game-sdk';
import { hudSafe, hudText, telaFimDeJogo } from '@flix/game-kit/src/phaserHud';
import {
  ANDARES,
  AFUNDA,
  LARG_PARTE,
  PARTES,
  PO_BONECO,
  PO_BONUS,
  COLS,
  ENTRE_ANDARES,
  FUNDO_TRENO,
  Jogo,
  TILE,
  andarY,
  colX,
  type Entrada,
  type Evento,
  type Inimigo,
  type Peca,
} from '../logic';
import { OX, PAINEL, TELA_H, TELA_W, gravarRecorde, lerRecorde } from '../tela';
import { som } from '../som';

const TEXTURA_PECA = ['peca-base', 'peca-tronco', 'peca-cachecol', 'peca-cabeca'];
const PRONTO = 1.4;

/** camadas de desenho */
const D = { fundo: 0, escada: 1, piso: 2, peca: 3, treno: 4, bonus: 5, inimigo: 6, noel: 7, nuvem: 8, neve: 9, texto: 10, hud: 20, fim: 30 };

export class PlayScene extends Phaser.Scene {
  private jogo!: Jogo;
  private bridge!: HubBridge;
  private toque = false;
  private runId = '';
  private inicio = 0;
  private recorde = 0;
  private pronto = 0;
  private faseDesenhada = -1;
  private acabou = false;

  private mapaObjs: Phaser.GameObjects.GameObject[] = [];
  private fundo!: Phaser.GameObjects.Image;
  private pecaSpr = new Map<number, Phaser.GameObjects.Image[]>();
  /** quanto cada parte já afundou no desenho (desliza até o valor da regra) */
  private pecaAfunda = new Map<number, number[]>();
  private trenos: Phaser.GameObjects.Image[] = [];
  /** boneco completo -> hora em que começou a piscar */
  private piscando = new Map<number, number>();
  private inimSpr: Phaser.GameObjects.Sprite[] = [];
  private gelo: Phaser.GameObjects.Image[] = [];
  private noel!: Phaser.GameObjects.Sprite;
  private nuvemSpr: Phaser.GameObjects.Sprite[] = [];
  private bonusSpr!: Phaser.GameObjects.Image;
  private neve: { o: Phaser.GameObjects.Rectangle; v: number; f: number }[] = [];

  private txtPontos!: Phaser.GameObjects.BitmapText;
  private txtRecorde!: Phaser.GameObjects.BitmapText;
  private txtFase!: Phaser.GameObjects.BitmapText;
  private txtNome!: Phaser.GameObjects.BitmapText;
  private txtAviso!: Phaser.GameObjects.BitmapText;
  private icVidas: Phaser.GameObjects.Image[] = [];
  private icPo: Phaser.GameObjects.Image[] = [];

  private teclas!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private teclasPo: Phaser.Input.Keyboard.Key[] = [];
  private poToque = false;
  private dpad = { x: 80, y: 590, r: 74 };
  private botaoPo = { x: TELA_W - 80, y: 590, r: 52 };
  private dpadSetas: Phaser.GameObjects.Graphics | null = null;

  constructor() {
    super('Play');
  }

  create(): void {
    this.bridge = this.registry.get('bridge') as HubBridge;
    this.toque = this.registry.get('toque') as boolean;
    const q = new URLSearchParams(window.location.search);
    const fase = Math.max(0, (Number(q.get('fase')) || 1) - 1);
    this.jogo = new Jogo({ fase });
    this.recorde = lerRecorde();
    this.faseDesenhada = -1;
    this.acabou = false;
    this.pecaSpr = new Map();
    this.pecaAfunda = new Map();
    this.trenos = [];
    this.piscando = new Map();
    this.mapaObjs = [];
    this.inimSpr = [];
    this.gelo = [];
    this.nuvemSpr = [];
    this.neve = [];
    this.icVidas = [];
    this.icPo = [];

    this.fundo = this.add.image(OX + 320, TELA_H / 2, 'fundo-vila').setDepth(D.fundo);
    this.paineis();
    this.criarNeve();

    this.noel = this.add.sprite(0, 0, 'noel-andar', 0).setOrigin(0.5, 1).setDepth(D.noel);
    this.bonusSpr = this.add.image(0, 0, 'itens-bonus', 0).setOrigin(0.5, 1).setDepth(D.bonus).setVisible(false);
    this.txtAviso = hudText(this, OX + 320, 300, '', 4).setOrigin(0.5).setDepth(D.texto).setTint(0xf6e7c1);

    const kb = this.input.keyboard!;
    const k = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    this.teclas = {
      up: k.UP!, down: k.DOWN!, left: k.LEFT!, right: k.RIGHT!, w: k.W!, a: k.A!, s: k.S!, d: k.D!,
    };
    this.teclasPo = ['SPACE', 'Z', 'X', 'K'].map((n) => kb.addKey(n));
    kb.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
    if (this.toque) this.controlesToque();

    this.runId = this.bridge.newRunId();
    this.bridge.sendStarted(this.runId);
    this.inicio = this.time.now;
    this.desenharFase();
    this.mostrarPronto();
    if (q.has('debug')) Object.assign(window, { __natal: this.jogo, __natalCena: this });
  }

  // ---------- montagem da tela ----------

  private paineis(): void {
    const g = this.add.graphics().setDepth(D.hud - 1);
    g.fillStyle(0x0a1230, 1).fillRect(0, 0, PAINEL, TELA_H).fillRect(TELA_W - PAINEL, 0, PAINEL, TELA_H);
    g.fillStyle(0x1d2a5c, 1).fillRect(PAINEL - 4, 0, 4, TELA_H).fillRect(TELA_W - PAINEL, 0, 4, TELA_H);
    g.fillStyle(0xd4142c, 1).fillRect(PAINEL - 2, 0, 2, TELA_H).fillRect(TELA_W - PAINEL + 2, 0, 2, TELA_H);

    this.add.image(PAINEL / 2, 34, 'logo').setScale(0.34).setDepth(D.hud);
    const rot = (x: number, y: number, s: string, cor = 0x9fc3ff) => hudText(this, x, y, s, 2).setOrigin(0.5, 0).setDepth(D.hud).setTint(cor);
    rot(PAINEL / 2, 84, '1UP', 0xff6b6b);
    this.txtPontos = hudText(this, PAINEL / 2, 104, '0', 3).setOrigin(0.5, 0).setDepth(D.hud);
    rot(PAINEL / 2, 146, 'RECORDE', 0xffd75e);
    this.txtRecorde = hudText(this, PAINEL / 2, 166, String(this.recorde), 3).setOrigin(0.5, 0).setDepth(D.hud);
    rot(PAINEL / 2, 214, 'VIDAS');
    rot(PAINEL / 2, 290, 'PÓ MÁGICO');

    const x2 = TELA_W - PAINEL / 2;
    rot(x2, 30, 'FASE', 0xff6b6b);
    this.txtFase = hudText(this, x2, 50, '1', 4).setOrigin(0.5, 0).setDepth(D.hud);
    this.txtNome = hudText(this, x2, 92, '', 2).setOrigin(0.5, 0).setDepth(D.hud).setCenterAlign();
    if (!this.toque) {
      const ajuda = ['SETAS OU WASD', 'ANDAR E SUBIR', '', 'ESPAÇO OU Z', 'PÓ MÁGICO', '', 'PISE NA PEÇA', 'DE PONTA A', 'PONTA PARA', 'ELA CAIR'];
      hudText(this, x2, 420, '', 2).setText(multilinha(ajuda)).setOrigin(0.5, 0).setDepth(D.hud).setCenterAlign().setTint(0x9fc3ff);
    }
  }

  private criarNeve(): void {
    for (let i = 0; i < 70; i++) {
      const s = Phaser.Math.Between(2, 3);
      const o = this.add
        .rectangle(Phaser.Math.Between(0, TELA_W), Phaser.Math.Between(0, TELA_H), s, s, 0xffffff, Phaser.Math.FloatBetween(0.4, 0.85))
        .setDepth(D.neve);
      this.neve.push({ o, v: Phaser.Math.FloatBetween(18, 46), f: Phaser.Math.FloatBetween(0, 6) });
    }
  }

  private controlesToque(): void {
    const g = this.add.graphics().setDepth(D.hud + 1);
    const { x, y, r } = this.dpad;
    g.fillStyle(0xffffff, 0.12).fillCircle(x, y, r);
    g.lineStyle(3, 0x9fc3ff, 0.5).strokeCircle(x, y, r);
    g.fillStyle(0xffffff, 0.75);
    const seta = (ax: number, ay: number, ang: number) => {
      const p = (d: number, a: number) => [x + ax + Math.cos(ang + a) * d, y + ay + Math.sin(ang + a) * d] as const;
      const [x1, y1] = p(16, 0);
      const [x2, y2] = p(12, 2.3);
      const [x3, y3] = p(12, -2.3);
      g.fillTriangle(x1, y1, x2, y2, x3, y3);
    };
    seta(0, -44, -Math.PI / 2);
    seta(0, 44, Math.PI / 2);
    seta(-44, 0, Math.PI);
    seta(44, 0, 0);
    this.dpadSetas = g;
    const b = this.botaoPo;
    const gb = this.add.graphics().setDepth(D.hud + 1);
    gb.fillStyle(0x3a8dff, 0.55).fillCircle(b.x, b.y, b.r);
    gb.lineStyle(4, 0xcfe6ff, 0.8).strokeCircle(b.x, b.y, b.r);
    this.add.image(b.x, b.y - 6, 'hud-icones', 1).setScale(2).setDepth(D.hud + 2);
    hudText(this, b.x, b.y + 22, 'PÓ', 2).setOrigin(0.5, 0).setDepth(D.hud + 2);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) <= b.r + 16) this.poToque = true;
    });
  }

  /** desenha andares, escadas e trenós da fase atual */
  private desenharFase(): void {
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

    const j = this.jogo;
    const m = j.mapa;
    this.fundo.setTint(escurecer(j.nivel.tom, 0.55));
    for (let r = 0; r < ANDARES - 1; r++)
      for (let c = 0; c < COLS; c++)
        if (m.temEscada(r, c))
          this.mapaObjs.push(
            this.add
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
          this.add
            .tileSprite(OX + a * TILE, andarY(r) - 7, (c - a) * TILE, 30, 'piso')
            .setOrigin(0, 0)
            .setDepth(D.piso),
        );
      }
    }
    for (const b of j.nivel.bonecos) {
      const t = this.add.image(OX + b.col * TILE + 64, FUNDO_TRENO - 16, 'treno').setOrigin(0.5, 0).setDepth(D.treno);
      this.trenos.push(t);
      this.mapaObjs.push(t);
    }

    for (const p of j.pecas)
      this.pecaSpr.set(
        p.id,
        Array.from({ length: PARTES }, (_, i) => this.add.image(0, 0, TEXTURA_PECA[p.tipo]!, `s${i}`).setOrigin(0.5, 1).setDepth(D.peca + p.tipo * 0.01)),
      );
    for (const e of j.inimigos) {
      this.inimSpr.push(this.add.sprite(0, 0, `${e.tipo}-andar`, 0).setOrigin(0.5, 1).setDepth(D.inimigo).setVisible(false));
      this.gelo.push(this.add.image(0, 0, 'congelado').setDepth(D.inimigo + 0.5).setVisible(false).setAlpha(0.9));
    }
    this.txtFase.setText(String(j.fase + 1));
    this.txtNome.setText(multilinha(quebrar(j.nivel.nome, 11)));
    this.faseDesenhada = j.fase;
  }

  private mostrarPronto(): void {
    this.pronto = PRONTO;
    const n = this.jogo.nivel;
    this.txtAviso.setText(multilinha([`FASE ${this.jogo.fase + 1}`, n.nome, '', 'PRONTO!'])).setCenterAlign().setVisible(true);
  }

  // ---------- laço ----------

  private dt = 0;

  update(_t: number, dms: number): void {
    const dt = Math.min(0.05, dms / 1000);
    this.dt = dt;
    this.atualizarNeve(dt);
    if (this.acabou) return;
    const j = this.jogo;
    const ent = this.entrada();
    if (this.pronto > 0) {
      this.pronto -= dt;
      if (this.pronto <= 0) this.txtAviso.setVisible(false);
    } else {
      const antes = j.estado;
      j.atualizar(dt, ent);
      for (const ev of j.eventos) this.evento(ev);
      if (antes === 'pego' && j.estado === 'joga') {
        // nova vida: inimigos voltam para a espera
        this.mostrarPronto();
      }
    }
    if (j.fase !== this.faseDesenhada) {
      this.desenharFase();
      this.mostrarPronto();
    }
    this.desenhar();
  }

  private entrada(): Entrada {
    const t = this.teclas;
    let h: -1 | 0 | 1 = t.left.isDown || t.a.isDown ? -1 : t.right.isDown || t.d.isDown ? 1 : 0;
    let v: -1 | 0 | 1 = t.up.isDown || t.w.isDown ? -1 : t.down.isDown || t.s.isDown ? 1 : 0;
    let po = this.teclasPo.some((k) => Phaser.Input.Keyboard.JustDown(k));
    if (this.toque) {
      for (const p of this.input.manager.pointers) {
        if (!p || !p.isDown) continue;
        const dx = p.x - this.dpad.x;
        const dy = p.y - this.dpad.y;
        if (Math.hypot(dx, dy) > this.dpad.r + 30 || Math.hypot(dx, dy) < 8) continue;
        if (Math.abs(dx) > Math.abs(dy)) h = dx < 0 ? -1 : 1;
        else v = dy < 0 ? -1 : 1;
      }
      if (this.poToque) po = true;
      this.poToque = false;
      this.dpadSetas?.setAlpha(h || v ? 1 : 0.8);
    }
    return { h, v, po };
  }

  private evento(ev: Evento): void {
    switch (ev.tipo) {
      case 'pontos':
        this.pontosVoando(ev.x, ev.y, ev.valor);
        break;
      case 'pousou':
        som.tocar(ev.noTreno ? 'treno' : 'pousou');
        if (ev.noTreno) this.cameras.main.shake(80, 0.002);
        break;
      case 'boneco-completo':
        this.piscando.set(ev.boneco, this.time.now);
        {
          const b = this.jogo.nivel.bonecos[ev.boneco]!;
          this.textoVoando(b.col * TILE + 64, FUNDO_TRENO - 110, `+${PO_BONECO} PÓ`, 0x8fd0ff);
        }
        break;
      case 'bonus':
        som.tocar('bonus');
        this.textoVoando(this.jogo.noel.x, this.jogo.noel.y - 70, `+${PO_BONUS} PÓ`, 0x8fd0ff);
        break;
      case 'fase-completa':
        som.tocar('fase');
        this.txtAviso.setText('BONECOS PRONTOS!').setVisible(true);
        break;
      case 'fim':
        this.fimDeJogo();
        break;
      case 'pego':
        som.tocar('pego');
        break;
      default:
        som.tocar(ev.tipo);
    }
  }

  private textoVoando(x: number, y: number, texto: string, cor: number): void {
    const t = hudText(this, OX + x, y, texto, 3).setOrigin(0.5).setDepth(D.texto).setTint(cor);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, delay: 300, duration: 1300, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  private pontosVoando(x: number, y: number, valor: number): void {
    const t = hudText(this, OX + x, y, String(valor), valor >= 500 ? 3 : 2)
      .setOrigin(0.5)
      .setDepth(D.texto)
      .setTint(valor >= 1000 ? 0xffd75e : valor >= 500 ? 0xff9f6b : 0xffffff);
    this.tweens.add({ targets: t, y: y - 36, alpha: 0, duration: 1000, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  private atualizarNeve(dt: number): void {
    for (const n of this.neve) {
      n.f += dt;
      n.o.y += n.v * dt;
      n.o.x += Math.sin(n.f * 1.3) * 12 * dt;
      if (n.o.y > TELA_H + 4) {
        n.o.y = -4;
        n.o.x = Phaser.Math.Between(0, TELA_W);
      }
    }
  }

  // ---------- desenho do estado ----------

  private desenhar(): void {
    const j = this.jogo;
    for (const p of j.pecas) this.desenharPeca(p);
    this.piscarTrenos();
    j.inimigos.forEach((e, i) => this.desenharInimigo(e, this.inimSpr[i]!, this.gelo[i]!));
    this.desenharNoel();
    this.desenharNuvens();

    const b = j.bonus;
    this.bonusSpr.setVisible(!!b && (b.t > 2 || Math.floor(b.t * 8) % 2 === 0));
    if (b) this.bonusSpr.setFrame(b.tipo).setPosition(OX + b.x, b.y - 2 + Math.sin(j.tempo * 5) * 2);

    this.txtPontos.setText(String(j.pontos));
    if (j.pontos > this.recorde) this.txtRecorde.setText(String(j.pontos));
    this.icones(this.icVidas, j.vidas, 0, 244);
    this.icones(this.icPo, j.po, 1, 320);
  }

  private icones(lista: Phaser.GameObjects.Image[], n: number, frame: number, y: number): void {
    while (lista.length < n) lista.push(this.add.image(0, 0, 'hud-icones', frame).setDepth(D.hud));
    lista.forEach((im, i) => {
      im.setVisible(i < n);
      const lin = Math.floor(i / 5);
      const col = i % 5;
      const naLinha = Math.min(5, n - lin * 5);
      im.setPosition(PAINEL / 2 + (col - (naLinha - 1) / 2) * 27, y + lin * 28);
    });
  }

  /** trenó com boneco completo pisca em verde, devagar, por 3 s */
  private piscarTrenos(): void {
    for (const [b, t0] of this.piscando) {
      const t = (this.time.now - t0) / 1000;
      const tintas = [this.trenos[b], ...this.jogo.pecas.filter((p) => p.boneco === b).flatMap((p) => this.pecaSpr.get(p.id) ?? [])];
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

  private desenharPeca(p: Peca): void {
    const sprs = this.pecaSpr.get(p.id);
    if (!sprs) return;
    const quique = p.quique > 0 ? -Math.sin((p.quique / 0.18) * Math.PI) * 4 : 0;
    const balanca = p.estado === 'caindo' ? Math.sin(this.jogo.tempo * 30) : 0;
    let vis = this.pecaAfunda.get(p.id);
    if (!vis) this.pecaAfunda.set(p.id, (vis = Array<number>(PARTES).fill(0)));
    const k = Math.min(1, this.dt * 14); // desliza em ~0,15 s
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

  private desenharNoel(): void {
    const j = this.jogo;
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
    if (n.andando && this.pronto <= 0) {
      if (s.anims.currentAnim?.key !== 'noel-andar' || !s.anims.isPlaying) s.play('noel-andar');
    } else {
      s.anims.stop();
      s.setTexture('noel-andar', 0);
    }
  }

  private desenharNuvens(): void {
    const ns = this.jogo.nuvens;
    while (this.nuvemSpr.length < ns.length) this.nuvemSpr.push(this.add.sprite(0, 0, 'po-magico', 0).setDepth(D.nuvem));
    this.nuvemSpr.forEach((s, i) => {
      const nv = ns[i];
      if (!nv) {
        s.setVisible(false);
        return;
      }
      const [x0, y0, x1, y1] = this.jogo.areaNuvem(nv);
      s.setVisible(true)
        .setPosition(OX + (x0 + x1) / 2, (y0 + y1) / 2)
        .setFrame(Math.min(3, Math.floor((nv.t / 0.45) * 4)))
        .setFlipX(nv.dir === 'L')
        .setAngle(nv.dir === 'U' ? -90 : nv.dir === 'D' ? 90 : 0)
        .setScale(1.3);
    });
  }

  // ---------- fim ----------

  private fimDeJogo(): void {
    this.acabou = true;
    const j = this.jogo;
    som.tocar('fim');
    const novo = j.pontos > this.recorde;
    if (novo) gravarRecorde(j.pontos);
    this.bridge.sendGameOver({
      runId: this.runId,
      score: j.pontos,
      durationMs: Math.round(this.time.now - this.inicio),
      meta: { fase: j.fase + 1 },
    });
    const linhas: { texto: string; cor?: number }[] = [{ texto: `CHEGOU NA FASE ${j.fase + 1}` }];
    if (novo) linhas.push({ texto: 'NOVO RECORDE!', cor: 0xffd75e });
    telaFimDeJogo(this, {
      largura: TELA_W,
      altura: TELA_H,
      pontos: j.pontos,
      linhas,
      px: { titulo: 6, pontos: 6, texto: 3, botao: 4 },
      depth: D.fim,
      onReiniciar: () => this.scene.restart(),
    });
  }
}

/** escurece uma cor (fator de 0 a 1) */
function escurecer(cor: number, f: number): number {
  const c = Phaser.Display.Color.IntegerToColor(cor);
  return Phaser.Display.Color.GetColor(Math.round(c.red * f), Math.round(c.green * f), Math.round(c.blue * f));
}

/** texto de várias linhas na fonte do placar (o hudSafe sozinho tira as quebras de linha) */
function multilinha(l: string[]): string {
  return l.map(hudSafe).join('\n');
}

/** quebra o texto em linhas de até `max` letras */
function quebrar(s: string, max: number): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const p of s.split(' ')) {
    if (atual && (atual + ' ' + p).length > max) {
      linhas.push(atual);
      atual = p;
    } else atual = atual ? `${atual} ${p}` : p;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

