import Phaser from 'phaser';
import { hudText } from '@flix/game-kit/src/phaserHud';
import { abrirPainelArcade, botaoGuia } from './guia';
import { acessarCarteira, catalogo, criarCarteira, produtos } from './economia';
import { GAME_W } from './theme';

export function abrirLoja(scene: Phaser.Scene, fechar: () => void) {
  const { painel, margem, util } = abrirPainelArcade(scene, 'Loja', fechar);
  painel.setName('loja');
  const texto = (x: number, y: number, s: string, px: number, cor = 0xffffff) =>
    hudText(scene, x, y, s.toUpperCase(), px).setTint(cor);
  const saldo = texto(GAME_W / 2, 63, '...', 2.3, 0xffdf88).setOrigin(0, .5);
  painel.add([scene.add.image(GAME_W / 2 - 20, 63, 'moeda').setDisplaySize(26, 26), saldo]);
  const corpo = scene.add.container(0, 0);
  painel.add(corpo);
  let carteira = criarCarteira();
  let pronto = false, ocupado = false, foco = 0, aviso = '';
  async function carregar() {
    try { carteira = (await acessarCarteira()).carteira; pronto = true; }
    catch { aviso = 'Não foi possível carregar a carteira.'; }
    if (painel.active) desenhar();
  }
  async function comprar() {
    if (!pronto || ocupado || !painel.active) return;
    const id = produtos[foco]!;
    const nivel = carteira.niveis[id];
    const equipado = carteira.violeta;
    ocupado = true;
    aviso = '';
    try {
      const equipar = id === 'violeta' && nivel > 0;
      const resultado = await acessarCarteira(equipar
        ? { acao: 'equipar', ativo: !equipado }
        : { acao: 'comprar', produto: id, nivel });
      carteira = resultado.carteira;
      if (!resultado.ok) aviso = 'Confira o saldo e o nível.';
      else if (!equipar) aviso = 'Compra concluída.';
    } catch { aviso = 'Falha ao salvar. Tente novamente.'; }
    ocupado = false;
    if (painel.active) desenhar();
  }
  function selecionar(i: number) {
    if (ocupado) return;
    foco = (i + produtos.length) % produtos.length;
    aviso = '';
    desenhar();
  }
  function desenhar() {
    corpo.removeAll(true);
    saldo.setText(pronto ? String(carteira.saldo) : '...');
    const largura = (util - 12) / 2;
    produtos.forEach((id, i) => {
      const item = catalogo[id], nivel = carteira.niveis[id];
      const x = margem + (i % 2) * (largura + 12), y = 104 + Math.floor(i / 2) * 84;
      const ativo = i === foco;
      const fundo = scene.add.rectangle(x, y, largura, 72, ativo ? 0x213954 : 0x14294a)
        .setOrigin(0).setStrokeStyle(ativo ? 3 : 1, ativo ? 0x62caff : 0x32739e)
        .setInteractive({ useHandCursor: true }).on('pointerdown', () => selecionar(i));
      const arte = scene.add.image(x + 38, y + 36, item.icone);
      arte.setScale(Math.min(48 / arte.width, 48 / arte.height));
      if (id === 'violeta') arte.setAngle(-90);
      const preco = item.precos[nivel];
      const status = id === 'violeta' && nivel ? (carteira.violeta ? 'Equipado' : 'Adquirido') :
        preco === undefined ? 'Nível máximo' : `${preco} moedas`;
      corpo.add([fundo, arte, texto(x + 76, y + 11, item.nome, 2.1),
        texto(x + 76, y + 41, pronto ? status : '...', 1.7, 0xffdf88)]);
    });
    const id = produtos[foco]!, item = catalogo[id], nivel = carteira.niveis[id];
    const preco = item.precos[nivel], cosmetico = id === 'violeta' && nivel > 0;
    corpo.add(texto(margem + 4, 361, item.nome + (id === 'violeta' ? '' : `   NV ${nivel}/${item.precos.length}`), 2.3, 0xffdf88));
    corpo.add(texto(margem + 4, 399, item.descricao, 1.9).setMaxWidth(util - 10));
    const ativo = pronto && (cosmetico || (preco !== undefined && carteira.saldo >= preco));
    const rotulo = cosmetico ? (carteira.violeta ? 'Desequipar' : 'Equipar') :
      preco === undefined ? 'Completo' : 'Comprar ' + preco;
    const botao = botaoGuia(scene, margem + util - 110, 468, 216, 46, rotulo, () => void comprar(), ativo);
    if (!ativo) botao.disableInteractive().setAlpha(.56);
    corpo.add([botao, texto(margem + 4, 458, aviso || (pronto && preco !== undefined && !ativo ? 'Saldo insuficiente' : ''), 1.8)]);
  }
  function teclado(e: KeyboardEvent) {
    if (e.repeat || ocupado) return;
    if (e.code === 'ArrowRight') selecionar(foco + 1);
    if (e.code === 'ArrowLeft') selecionar(foco - 1);
    if (e.code === 'ArrowDown') selecionar(foco + 2);
    if (e.code === 'ArrowUp') selecionar(foco - 2);
    if (e.code === 'Enter') void comprar();
  }
  scene.input.keyboard?.on('keydown', teclado);
  painel.once('destroy', () => scene.input.keyboard?.off('keydown', teclado));
  desenhar();
  void carregar();
  return painel;
}
