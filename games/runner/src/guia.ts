import Phaser from 'phaser';
import { desenharPlacaArcade, hudText } from '@flix/game-kit/src/phaserHud';
import { AEREOS, GAME_H, GAME_W, TERRESTRES } from './theme';
import { chefesVencidos } from './chefesVencidos';
import { ORDEM_CHEFES } from './progressaoChefes';

const secoes = ['Controles', 'Inimigos', 'Bosses', 'Itens', 'Partida'];
const nomesChefes = ['Rei do Ping', 'Regente da Estática', 'Escavadeira Cega', 'Caranguejo Submarino', 'Julya de Cache', 'Porteiro 404'];

function texto(scene: Phaser.Scene, x: number, y: number, valor: string, px = 2, cor = 0xffffff) {
  return hudText(scene, x, y, valor.toUpperCase(), px).setTint(cor);
}

export function botaoGuia(scene: Phaser.Scene, x: number, y: number, largura: number, altura: number,
  legenda: string, aoTocar: () => void, principal = false, px = 2) {
  const placa = scene.add.graphics();
  desenharPlacaArcade(placa, largura, altura, px, !principal, -altura / 2);
  const titulo = texto(scene, 0, -1, legenda, px).setOrigin(.5);
  const botao = scene.add.container(x, y, [placa, titulo]).setSize(largura, altura).setInteractive({ useHandCursor: true });
  botao.on('pointerover', () => botao.setScale(1.035));
  botao.on('pointerout', () => botao.setScale(1));
  botao.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    aoTocar();
  });
  return botao;
}

export function abrirPainelArcade(scene: Phaser.Scene, titulo: string, fechar: () => void, emJogo = false) {
  const w = Math.min(GAME_W - 32, 930);
  const x = (GAME_W - w) / 2, margem = x + 22, util = w - 44;
  const guia = scene.add.container(0, 0).setDepth(150).setName('guia');
  guia.add(scene.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x010819, .78).setInteractive());
  guia.add(scene.add.rectangle(GAME_W / 2, GAME_H / 2, w, 490, 0x0d1935).setStrokeStyle(5, 0x101020));
  guia.add(scene.add.rectangle(GAME_W / 2, 31, w - 10, 4, 0x438fc6));
  guia.add(scene.add.rectangle(margem, 46, 6, 32, 0xe32e40).setOrigin(0));
  guia.add(texto(scene, margem + 16, 44, titulo, 3));
  guia.add(botaoGuia(scene, x + w - 114, 64, 188, 44, emJogo ? 'Voltar ao jogo' : 'Voltar', fechar));
  return { painel: guia, margem, util };
}

export function abrirGuia(scene: Phaser.Scene, fechar: () => void, emJogo = false, noBoss = false) {
  const toque = scene.sys.game.device.input.touch;
  const { painel: guia, margem, util } = abrirPainelArcade(scene, 'Como jogar', fechar, emJogo);
  const corpo = scene.add.container(0, 0);
  const larguraAba = util / secoes.length;
  const abas = secoes.map((nome, i) => botaoGuia(scene, margem + (i + .5) * larguraAba, 122,
    larguraAba - 6, 46, nome, () => mostrar(i)));
  guia.add([...abas, corpo]);
  let atual = -1;
  let glitch: Phaser.Time.TimerEvent | undefined;
  const criptogramas = ['X?7-?', '0Z-?9', '?4-X?', '7?Z-0', 'X-?09', '4?X-7'];
  const vencidos = chefesVencidos();
  function linha(y: number, titulo: string, descricao: string) {
    const divisor = Math.round(util * .26);
    corpo.add(scene.add.rectangle(margem, y - 3, util, 62, 0x14294a).setOrigin(0));
    corpo.add(scene.add.rectangle(margem, y - 3, 4, 62, 0x32739e).setOrigin(0));
    corpo.add(texto(scene, margem + 12, y + 5, titulo, 1.85, 0xffdf88));
    const detalhe = texto(scene, margem + divisor, y + 3, descricao).setMaxWidth(util - divisor - 12);
    if (detalhe.height > 56) detalhe.setFontSize(7 * 1.75);
    corpo.add(detalhe);
  }
  function galeria(y: number, itens: ReadonlyArray<{ key: string; nome: string; oculto?: boolean }>, altura: number) {
    const celula = util / itens.length;
    const ocultos: Phaser.GameObjects.BitmapText[] = [];
    itens.forEach((item, i) => {
      const cx = margem + celula * (i + .5);
      let key = item.key;
      if (item.oculto) {
        key = 'sombra_' + item.key;
        if (!scene.textures.exists(key)) {
          const fonte = scene.textures.get(item.key).getSourceImage() as HTMLImageElement;
          const silhueta = scene.textures.createCanvas(key, fonte.width, fonte.height)!;
          silhueta.context.drawImage(fonte, 0, 0);
          silhueta.context.globalCompositeOperation = 'source-in';
          silhueta.context.fillStyle = '#445372';
          silhueta.context.fillRect(0, 0, fonte.width, fonte.height);
          silhueta.refresh();
        }
      }
      const img = scene.add.image(cx, y, key, key.startsWith('en_') ? 0 : undefined);
      img.setScale(Math.min((celula - 16) / img.width, altura / img.height));
      const nome = texto(scene, cx, y + altura / 2 + 2, item.oculto ? criptogramas[i]! : item.nome, 1.7)
        .setOrigin(.5, 0).setCenterAlign().setMaxWidth(celula - 6);
      corpo.add([img, nome]);
      if (item.oculto) {
        corpo.add(texto(scene, cx, y, '?', 2.8).setOrigin(.5));
        ocultos.push(nome);
      }
    });
    if (ocultos.length) {
      let passo = 0;
      glitch = scene.time.addEvent({ delay: 360, loop: true, callback: () => {
        passo++;
        ocultos.forEach((nome, i) => nome.setText(criptogramas[(passo + i) % criptogramas.length]!));
      } });
    }
  }
  function mostrar(i: number) {
    atual = (i + secoes.length) % secoes.length;
    glitch?.remove();
    glitch = undefined;
    corpo.removeAll(true);
    abas.forEach((aba, n) => desenharPlacaArcade(aba.getAt(0) as Phaser.GameObjects.Graphics, aba.width, aba.height, 2, n !== atual, -aba.height / 2));
    if (atual === 1) {
      corpo.add(texto(scene, margem, 161, 'Terrestres: pule por cima ou atire na altura deles.', 1.85, 0xffdf88));
      galeria(225, TERRESTRES, 72);
      corpo.add(texto(scene, margem, 314, 'Aéreos: abaixe na altura da cabeça. Os altos passam por cima.', 1.8, 0xffdf88));
      galeria(381, AEREOS, 72);
    } else if (atual === 2) {
      corpo.add(texto(scene, margem, 162, 'Atravesse portais para encontrar os bosses.', 2, 0xffdf88));
      galeria(244, ORDEM_CHEFES.map((id, n) => ({ key: 'pose_' + id, nome: nomesChefes[n]!, oculto: !vencidos.has(id) })), 86);
      linha(347, 'Desviar', 'Pule o ataque rasteiro. Abaixe quando o golpe vier pelo alto.');
      linha(417, 'Contra-atacar', 'Quando aparecer o aviso, ' + (toque ? 'toque na tela' : 'aperte Espaço') + ' em até 5 segundos. Se o tempo acabar, o duelo recomeça.');
    } else {
      const linhas = atual === 0 ? [
        ['Pular', toque ? 'Arraste para cima e mantenha o dedo na tela para ganhar altura.' : 'Aperte W ou ▲. Segure para pular mais alto.'],
        ['Abaixar', toque ? 'Arraste para baixo e segure. Solte para levantar.' : 'Segure S ou ▼ para deslizar. No ar, o comando acelera a queda.'],
        ['Atirar', toque ? 'Com a pistola, toque em ATIRAR. Use o outro dedo para pular ou abaixar.' : 'Com a pistola, aperte Espaço para atirar. Sem munição, Espaço também pula.'],
        ['Acelerar', toque ? 'Segure ACELERAR para correr. Solte para voltar ao ritmo normal.' : 'Segure D ou a seta direita para correr. Solte para desacelerar.'],
        ['Abrir o guia', toque ? 'No menu inicial, toque no botão ? para consultar o guia.' : 'Durante a partida, aperte H para abrir o guia. H ou Esc volta ao jogo.'],
      ] : atual === 3 ? [
        ['Pistola Wi-Fi', 'Derruba um inimigo comum com um tiro. A melhoria dá mais munição.'],
        ['Jetpack', 'Segure o pulo para voar. Se for atingida, Julya perde o jetpack e conserva a vida.'],
        ['Energia', 'Aumenta a distância pontuada por um tempo.'],
        ['Vida extra', 'Soma um coração às vidas que você ainda tem. Dá para acumular.'],
        ['Soco da Julya', 'Fortalece o contra-ataque da Julya na arena.'],
      ] : [
        ['Objetivo', 'Atravesse os portais. Seus pontos são a distância em metros multiplicada pelos abates.'],
        ['Vidas', 'Cada coração protege Julya de um golpe.'],
        ['Moedas e loja', 'Pegue moedas na pista e ganhe prêmios por portais e bosses. Gaste na loja entre corridas.'],
        ['Continuar', 'Na primeira derrota, se tiver pontos, retome com 1 vida e metade da pontuação.'],
        ['Depois do boss', 'Escolha uma melhoria para o restante da corrida.'],
      ];
      linhas.forEach(([titulo, desc], n) => linha(166 + n * 66, titulo!, desc!));
    }
  }
  const anterior = () => mostrar(atual - 1), proxima = () => mostrar(atual + 1);
  const kb = scene.input.keyboard;
  kb?.on('keydown-LEFT', anterior).on('keydown-RIGHT', proxima);
  guia.once('destroy', () => { glitch?.remove(); kb?.off('keydown-LEFT', anterior).off('keydown-RIGHT', proxima); });
  mostrar(noBoss ? 2 : 0);
  return guia;
}
