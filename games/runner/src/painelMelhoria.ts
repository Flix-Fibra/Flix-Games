import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { cargaArma, cargaEnergia, cargaJet, danoArma, danoSoco, type Melhoria, type Melhorias } from './logic';
import { FONT_TEXT, GAME_H, GAME_W } from './theme';

type Atributo = readonly [nome: string, valor: string];
interface Opcao {
  item: Melhoria;
  nome: string;
  textura?: string;
  cor: number;
  atributos(n: number): Atributo[];
}

const opcoes: Opcao[] = [
  { item: 'gun', nome: 'Pistola Wi-Fi', textura: 'arma', cor: 0x71dcff, atributos: n => [
    ['Dano por tiro', `${danoArma(n)} → ${danoArma(n + 1)}`],
    ['Munição', `${cargaArma(n)} → ${cargaArma(n + 1)}`],
  ] },
  { item: 'router', nome: 'Jetpack', textura: 'router', cor: 0xffcb62, atributos: n => [
    ['Tempo de voo', `${cargaJet(n) / 1000} → ${cargaJet(n + 1) / 1000} s`],
  ] },
  { item: 'energy', nome: 'Energia x3', textura: 'bateria', cor: 0x72ecb9, atributos: n => [
    ['Duração do x3', `${cargaEnergia(n) / 1000} → ${cargaEnergia(n + 1) / 1000} s`],
  ] },
  { item: 'vida', nome: 'Vida Extra', cor: 0xff829b, atributos: n => [
    ['Vidas extras', `${n} → ${n + 1}`],
    ['Proteção por vida', '1 golpe'],
  ] },
  { item: 'soco', nome: 'Soco da Julya', textura: 'pl_soco', cor: 0xffba7b, atributos: n => [
    ['Dano por soco', `${danoSoco(n)} → ${danoSoco(n + 1)}`],
  ] },
];

export function abrirPainelMelhoria(scene: Phaser.Scene, niveis: Melhorias,
  selecionar: (item: Melhoria) => void): Phaser.GameObjects.Container {
  const centro = GAME_W / 2;
  const painel = scene.add.container(0, 0).setName('painel-melhoria').setDepth(100);
  const largura = Math.min(868, GAME_W - 28);
  const intervalo = 12;
  const cartaoW = Math.floor((largura - 40 - intervalo * 2) / 3);
  const cartoes: Phaser.GameObjects.Rectangle[] = [];
  let foco = 0;
  let confirmou = false;

  painel.add(scene.add.rectangle(centro, GAME_H / 2, GAME_W, GAME_H, 0x030918, .80));
  painel.add(scene.add.rectangle(centro, 270, largura, 466, 0x10192c).setStrokeStyle(2, 0x536895));
  painel.add(hudText(scene, centro, 68, 'ESCOLHA UMA MELHORIA', 3).setOrigin(.5));

  function focar(i: number) {
    foco = i;
    cartoes.forEach((cartao, indice) => {
      cartao.setFillStyle(indice === foco ? 0x213954 : 0x152338)
        .setStrokeStyle(indice === foco ? 4 : 1, indice === foco ? opcoes[indice]!.cor : 0x53637c);
    });
  }

  function confirmar(i: number) {
    if (confirmou || !painel.active) return;
    confirmou = true;
    painel.destroy();
    selecionar(opcoes[i]!.item);
  }

  const texto = (x: number, y: number, conteudo: string, tamanho: number, cor: string, origem = .5) =>
    scene.add.text(x, y, conteudo, { fontFamily: FONT_TEXT, fontSize: `${tamanho}px`, color: cor })
      .setOrigin(origem, .5);

  opcoes.forEach((opcao, i) => {
    const segunda = i >= 3;
    const cx = centro + (segunda ? i - 3.5 : i - 1) * (cartaoW + intervalo);
    const topo = segunda ? 281 : 100;
    const esquerda = cx - cartaoW / 2 + 15;
    const cartao = scene.add.rectangle(cx, topo + 82, cartaoW, 164).setName('upgrade-' + opcao.item)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => focar(i))
      .on('pointerdown', () => confirmar(i));
    cartoes.push(cartao);
    painel.add(cartao);
    painel.add(scene.add.rectangle(esquerda + 11, topo + 23, 24, 24, 0x0b1529).setStrokeStyle(1, opcao.cor));
    painel.add(hudText(scene, esquerda + 11, topo + 23, String(i + 1), 1.5).setOrigin(.5).setTint(opcao.cor));
    if (opcao.textura) {
      const arte = scene.add.image(cx, topo + 33, opcao.textura, opcao.item === 'soco' ? 4 : undefined);
      arte.setScale(Math.min(77 / arte.width, 55 / arte.height));
      painel.add(arte);
    } else {
      painel.add(texto(cx, topo + 33, '♥', 44, '#ff829b'));
    }
    painel.add(hudText(scene, cx, topo + 74, opcao.nome.toUpperCase(), 2).setOrigin(.5).setTint(opcao.cor));
    painel.add(scene.add.rectangle(cx, topo + 94, cartaoW - 28, 1, 0x40536a));
    opcao.atributos(niveis[opcao.item]).forEach(([nome, valor], linha) => {
      const y = topo + 114 + linha * 26;
      painel.add(texto(esquerda, y, nome, 16, '#c6d7eb', 0));
      painel.add(texto(cx + cartaoW / 2 - 15, y, valor, 18, '#ffffff', 1).setFontStyle('bold'));
    });
  });
  focar(0);
  const instrucoes = scene.sys.game.device.input.touch
    ? 'Toque no item para melhorar.'
    : 'Clique, use 1–5 ou escolha com as setas e confirme com Enter.';
  painel.add(texto(centro, 475, instrucoes, 17, '#d0dcee'));

  const teclado = scene.input.keyboard;
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    switch (e.key) {
      case 'ArrowLeft': focar((foco + opcoes.length - 1) % opcoes.length); break;
      case 'ArrowRight': focar((foco + 1) % opcoes.length); break;
      case 'ArrowUp': if (foco >= 3) focar(foco === 3 ? 0 : 2); break;
      case 'ArrowDown': if (foco < 3) focar(foco === 2 ? 4 : 3); break;
      case 'Enter': confirmar(foco); break;
      case '1': case '2': case '3': case '4': case '5': confirmar(Number(e.key) - 1); break;
      default: return;
    }
    e.preventDefault();
  };
  const fechar = () => painel.destroy();
  teclado?.on('keydown', aoTeclar);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, fechar);
  painel.once(Phaser.GameObjects.Events.DESTROY, () => {
    teclado?.off('keydown', aoTeclar);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, fechar);
  });
  return painel;
}
