import { createHubBridge, type HubToGame } from '@flix/game-sdk';
import { telaCheiaNoToque } from '@flix/game-kit/src/telaCheia';
import game_json from '../game.json';
import { aoGirar, esperarPaisagem } from './girar';
import { FUNDO_TRENO, Jogo, PO_BONECO, PO_BONUS, TILE, type Entrada, type Evento } from './logic';
import { Mundo3D } from './mundo/mundo';
import { gravarRecorde, lerRecorde, medirTela, recordeNatal } from './tela';
import { Interface } from './ui';
import { som } from './som';

/**
 * Sleigh Stack: cenário e personagens em 3D (mundo/), interface em HTML (ui.ts), regras em logic.ts.
 * Estados: menu (título por cima da fase 1) → joga → fim (REINICIAR volta a jogar).
 */

/** segundos do aviso "PRONTO!" antes de começar (e depois de perder uma vida) */
const PRONTO = 1.4;

const bridge = createHubBridge({
  gameId: game_json.id,
  sdkVersion: game_json.sdkVersion,
  avatarTier: game_json.avatarTier as 'A' | 'B',
  avatarViews: game_json.avatarViews as Array<'side'>,
});

type Estado = 'menu' | 'joga' | 'fim';
let estado: Estado = 'menu';
let pausadoHub = false;
let emPe = false;

bridge.onHubMessage((msg: HubToGame) => {
  switch (msg.type) {
    case 'init':
      recordeNatal.doHub(msg.recorde);
      som.mudo = msg.muted;
      break;
    case 'mute':
      som.mudo = msg.muted;
      break;
    case 'pause':
      pausadoHub = true;
      break;
    case 'resume':
      pausadoHub = false;
      break;
    case 'restart':
      comecar();
      break;
  }
});
bridge.sendReady();
window.addEventListener('contextmenu', (e) => e.preventDefault());
telaCheiaNoToque();

const toque = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
await esperarPaisagem(toque);
medirTela();

const q = new URLSearchParams(window.location.search);
const faseInicial = Math.max(0, (Number(q.get('fase')) || 1) - 1);

const ui = new Interface(toque);
const mundo = new Mundo3D(document.getElementById('game')!);
let jogo = new Jogo({ fase: faseInicial });
let recorde = lerRecorde();
let runId = '';
let inicio = 0;
let pronto = 0;
let faseDesenhada = -1;

function desenharFase(): void {
  mundo.montarFase(jogo);
  faseDesenhada = jogo.fase;
}

function mostrarPronto(): void {
  pronto = PRONTO;
  ui.aviso([`FASE ${jogo.fase + 1}`, jogo.nivel.nome], 'PRONTO!');
}

function comecar(): void {
  som.liberar();
  som.tocar('comecar');
  jogo = new Jogo({ fase: faseInicial });
  recorde = lerRecorde();
  desenharFase();
  mundo.mostrarSeta = true;
  ui.jogar();
  runId = bridge.newRunId();
  bridge.sendStarted(runId);
  inicio = performance.now();
  estado = 'joga';
  mostrarPronto();
}

function fimDeJogo(): void {
  estado = 'fim';
  som.tocar('fim');
  const novo = jogo.pontos > recorde;
  if (novo) gravarRecorde(jogo.pontos);
  bridge.sendGameOver({
    runId,
    score: jogo.pontos,
    durationMs: Math.round(performance.now() - inicio),
    meta: { fase: jogo.fase + 1 },
  });
  const r = { pontos: jogo.pontos, fase: jogo.fase + 1, novoRecorde: novo, recorde: Math.max(recorde, jogo.pontos) };
  window.setTimeout(() => {
    if (estado === 'fim') ui.fim(r);
  }, 700);
}

function evento(ev: Evento): void {
  switch (ev.tipo) {
    case 'pontos':
      ui.flutuar(ev.x, ev.y, String(ev.valor), ev.valor >= 1000 ? '#ffd75e' : ev.valor >= 500 ? '#ff9f6b' : '#ffffff', ev.valor >= 500);
      break;
    case 'pousou':
      som.tocar(ev.noTreno ? 'treno' : 'pousou');
      if (ev.noTreno) mundo.tremer();
      break;
    case 'boneco-completo': {
      mundo.piscar(ev.boneco);
      const b = jogo.nivel.bonecos[ev.boneco]!;
      ui.flutuar(b.col * TILE + 64, FUNDO_TRENO - 110, `+${PO_BONECO} PÓ`, '#8fd0ff', true);
      break;
    }
    case 'bonus':
      som.tocar('bonus');
      ui.flutuar(jogo.noel.x, jogo.noel.y - 70, `+${PO_BONUS} PÓ`, '#8fd0ff', true);
      break;
    case 'fase-completa':
      som.tocar('fase');
      ui.aviso(['BONECOS PRONTOS!']);
      break;
    case 'fim':
      fimDeJogo();
      break;
    case 'pego':
      som.tocar('pego');
      break;
    default:
      som.tocar(ev.tipo);
  }
}

// ---------- entrada ----------

const teclas = new Set<string>();
let poTecla = false;
const TECLAS_JOGO = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
window.addEventListener('keydown', (e) => {
  if (TECLAS_JOGO.has(e.code)) e.preventDefault();
  if (estado === 'menu' && (e.code === 'Enter' || e.code === 'Space') && !e.repeat) return void comecar();
  if (estado === 'fim' && ui.fimAberto && e.code === 'Enter' && !e.repeat) return void comecar();
  teclas.add(e.code);
  if (!e.repeat && ['Space', 'KeyZ', 'KeyX', 'KeyK'].includes(e.code)) poTecla = true;
});
window.addEventListener('keyup', (e) => teclas.delete(e.code));
window.addEventListener('blur', () => teclas.clear());

function entrada(): Entrada {
  const t = (...cs: string[]) => cs.some((c) => teclas.has(c));
  const a = ui.apertado;
  const esq = t('ArrowLeft', 'KeyA') || a.esq;
  const dir = t('ArrowRight', 'KeyD') || a.dir;
  const cima = t('ArrowUp', 'KeyW') || a.cima;
  const baixo = t('ArrowDown', 'KeyS') || a.baixo;
  const h: -1 | 0 | 1 = esq && !dir ? -1 : dir && !esq ? 1 : 0;
  const v: -1 | 0 | 1 = cima && !baixo ? -1 : baixo && !cima ? 1 : 0;
  const po = poTecla || ui.poToques > 0;
  poTecla = false;
  ui.poToques = 0;
  return { h, v, po };
}

ui.aoJogar = () => {
  if (estado !== 'joga') comecar();
};

// ---------- laço ----------

function passo(dt: number): void {
  const ent = entrada();
  if (estado !== 'joga') return;
  if (pronto > 0) {
    pronto -= dt;
    if (pronto <= 0) ui.aviso(null);
  } else {
    const antes = jogo.estado;
    jogo.atualizar(dt, ent);
    for (const ev of jogo.eventos) evento(ev);
    // nova vida: inimigos voltam para a espera
    if (antes === 'pego' && jogo.estado === 'joga') mostrarPronto();
  }
  if (jogo.fase !== faseDesenhada) {
    desenharFase();
    mostrarPronto();
  }
}

let antes = performance.now();
function quadro(agora: number): void {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - antes) / 1000);
  antes = agora;
  if (medirTela()) ui.posicionar();
  if (pausadoHub || emPe) return;
  passo(dt);
  mundo.atualizar(jogo, dt, estado !== 'joga' || pronto > 0);
  if (estado !== 'menu') ui.placar({ pontos: jogo.pontos, recorde, vidas: jogo.vidas, po: jogo.po, fase: jogo.fase + 1, nome: jogo.nivel.nome });
}

// título: a fase 1 montada atrás do menu, sem a seta do Noel
desenharFase();
mundo.mostrarSeta = false;
ui.menu(recorde);
// o recorde do servidor pode chegar depois de o menu aparecer
recordeNatal.aoReceber(() => {
  recorde = lerRecorde();
  if (estado === 'menu') ui.menu(recorde);
});
requestAnimationFrame(quadro);

if (toque) aoGirar((p) => (emPe = p));
if (q.has('debug')) Object.assign(window, { __natal: () => jogo });
