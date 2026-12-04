import Phaser from 'phaser';
import { Cpu, INTRO_FRAMES, Match, MOVES, ROSTER, type Character } from './combat';
import { paintEffects, paintShadows } from './art';
import { Controls, KEY_CONTROLS, type Control } from './controls';
import { createStage, preloadStage } from './stage';
import { paintBrasa, preloadBrasa } from './brasa';
import { paintNilo, preloadNilo } from './nilo';
import './style.css';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<div class="shell"><header class="masthead"><div class="brand"><b>FLIX</b> FIGHTERS</div><div class="edition">ESTAÇÃO AURORA</div></header>
<section class="arena" aria-label="Arena de combate Estação Aurora"><div id="stage"></div>
<div class="hud"><div><div class="fighter-name"><span id="name0">NILO</span><small>JOGADOR 01</small></div><div class="health" role="meter" aria-label="Vida do jogador" aria-valuemin="0" aria-valuemax="100" id="hp0"><i></i></div><div class="meter" title="Energia"><i id="energy0"></i></div><div class="rounds" id="wins0">○ ○</div></div>
<div class="clock"><small id="round">ROUND 01</small><strong id="timer">99</strong></div>
<div class="right"><div class="fighter-name"><span id="name1">BRASA</span><small>CPU</small></div><div class="health" role="meter" aria-label="Vida da CPU" aria-valuemin="0" aria-valuemax="100" id="hp1"><i></i></div><div class="meter" title="Energia"><i id="energy1"></i></div><div class="rounds" id="wins1">○ ○</div></div></div>
<div class="callout" id="callout" role="status" aria-live="polite"></div><div class="combo" id="combo0"></div><div class="combo cpu" id="combo1"></div><div class="arena-label">ESTAÇÃO AURORA / 18:47</div>
<div class="overlay" id="menu"><div class="eyebrow">ELETRICIDADE CONTRA FOGO</div><h1>FLIX<br><span>FIGHTERS</span></h1><p class="subtitle">Escolha seu lutador.</p><div class="choices"><button class="choice" data-character="nilo" aria-pressed="true"><img src="./art/nilo/portrait.webp" class="portrait" alt="">NILO<small>Alcance · Eletricidade</small></button><button class="choice" data-character="brasa" aria-pressed="false"><img src="./art/brasa/portrait.webp" class="portrait" alt="">BRASA<small>Pressão · Fogo</small></button></div><label class="settings">Adversário <select id="difficulty"><option value="normal">Normal</option><option value="easy">Fácil</option></select></label><button class="primary" id="start">ENTRAR NA ARENA ↗</button></div>
<div class="overlay" id="pause" hidden><div class="eyebrow">INTERVALO</div><h1>PAUSADO</h1><p class="subtitle">O combate para ao sair desta janela.</p><button class="primary" id="resume">CONTINUAR</button><p><button id="back">Escolher personagem</button></p></div>
<div class="overlay" id="result" hidden><div class="eyebrow">FIM DO DUELO</div><h1 id="result-title">VITÓRIA</h1><p class="subtitle" id="result-score"></p><button class="primary" id="rematch">REVANCHE</button><p><button id="select">Escolher personagem</button></p></div></section>
<div id="touch-controls" class="touch-controls" aria-label="Controles de luta">
<div class="touch-directions"><button data-control="left" aria-label="Andar para a esquerda">←</button><button data-control="right" aria-label="Andar para a direita">→</button></div>
<div class="touch-actions"><button data-control="strike">Golpe</button><button data-control="special">Especial</button></div></div>
<footer class="footer"><div class="controls"><kbd>← →</kbd> ou <kbd>A D</kbd> andar &nbsp; <kbd>J</kbd> golpe &nbsp; <kbd>L</kbd> especial · Parado em guarda</div><div><button id="pause-button">Pausar</button> <button id="help-button" aria-expanded="false">Comandos +</button></div></footer>
<div class="help" id="help" hidden>Ande para alcançar o rival e toque em Golpe (J) para socar. Toque de novo ao acertar para emendar o chute. Especial (L) custa 30 de energia. Solte a direção para defender quando seu lutador estiver livre. Uma defesa recebe 1 de dano. Esc pausa. Vence quem ganhar dois rounds. <a href="./PHASER-LICENSE.txt" target="_blank" rel="noopener">Créditos do motor</a></div><p class="metrics" id="metrics" hidden></p></div>`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let selected: Character = 'nilo', match = new Match(), cpu = new Cpu(), mode: 'menu' | 'play' | 'pause' | 'result' = 'menu';
let accumulator = 0, frames = 0, measureTime = 0, fps = 0, sound: AudioContext | null = null, muted = false;
const muteButton = document.createElement('button');
muteButton.textContent = 'Som: ligado'; muteButton.setAttribute('aria-pressed', 'false');
el('pause-button').parentElement!.prepend(muteButton);
muteButton.onclick = () => { muted = !muted; muteButton.textContent = muted ? 'Som: desligado' : 'Som: ligado'; muteButton.setAttribute('aria-pressed', String(muted)); };
const controls = new Controls();
const shell = document.querySelector<HTMLElement>('.shell')!;
const touchButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-control]')];
function clearInput() {
  controls.clear(); accumulator = 0;
  touchButtons.forEach(button => delete button.dataset.held);
}
function showMode(next: typeof mode) {
  mode = next; shell.dataset.mode = next; clearInput();
  el('menu').hidden = next !== 'menu'; el('pause').hidden = next !== 'pause'; el('result').hidden = next !== 'result';
  el<HTMLButtonElement>('pause-button').disabled = next !== 'play' && next !== 'pause';
  el('pause-button').textContent = next === 'pause' ? 'Continuar' : 'Pausar';
}
function start() {
  match = new Match(selected); cpu = new Cpu(42, el<HTMLSelectElement>('difficulty').value as 'easy' | 'normal');
  showMode('play'); (document.activeElement as HTMLElement)?.blur();
  try { sound ??= new AudioContext(); void sound.resume().catch(() => {}); } catch { /* Audio optional. */ }
}
function pause() { if (mode === 'play') { showMode('pause'); el('resume').focus(); } }
function resume() { showMode('play'); (document.activeElement as HTMLElement)?.blur(); }
el('start').onclick = start; el('rematch').onclick = start; el('resume').onclick = resume;
el('back').onclick = el('select').onclick = () => { showMode('menu'); el('start').focus(); };
el('pause-button').onclick = () => mode === 'pause' ? resume() : pause();
el('help-button').onclick = () => { el('help').hidden = !el('help').hidden; el('help-button').setAttribute('aria-expanded', String(!el('help').hidden)); };
document.querySelectorAll<HTMLButtonElement>('[data-character]').forEach(button => button.onclick = () => {
  selected = button.dataset.character as Character; match = new Match(selected);
  document.querySelectorAll('[data-character]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
});
window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLSelectElement) return;
  if (e.code === 'Escape' && !e.repeat) { if (mode === 'play') pause(); else if (mode === 'pause') resume(); return; }
  if (mode !== 'play') return;
  if (e.code === 'KeyR' && !e.repeat) { start(); return; }
  const control = KEY_CONTROLS[e.code];
  if (control) {
    e.preventDefault();
    if (!e.repeat) controls.press(e.code, control, match);
  }
});
window.addEventListener('keyup', e => controls.release(e.code));
for (const button of touchButtons) {
  const control = button.dataset.control as Control;
  button.addEventListener('pointerdown', e => {
    if (mode !== 'play' || e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    controls.press(String(e.pointerId), control, match);
    button.dataset.held = 'true';
  });
  const release = (e: PointerEvent) => {
    controls.release(String(e.pointerId));
    delete button.dataset.held;
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('contextmenu', e => e.preventDefault());
}
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
function hitSound(blocked: boolean) {
  if (muted || !sound || sound.state !== 'running') return;
  const osc = sound.createOscillator(), gain = sound.createGain(), now = sound.currentTime;
  osc.type = blocked ? 'triangle' : 'sawtooth'; osc.frequency.setValueAtTime(blocked ? 500 : 140, now);
  osc.frequency.exponentialRampToValueAtTime(45, now + 0.08);
  gain.gain.setValueAtTime(0.035, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain).connect(sound.destination); osc.start(); osc.stop(now + 0.1);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
}
const specialButton = document.querySelector<HTMLButtonElement>('[data-control="special"]')!;
const hudValues = new Map<string, string>();
function changed(key: string, value: string | number | boolean) {
  const text = String(value);
  if (hudValues.get(key) === text) return false;
  hudValues.set(key, text);
  return true;
}
let lastCallout = '';
function hud() {
  match.fighters.forEach((f, i) => {
    if (changed('name' + i, f.char)) {
      el('name' + i).textContent = ROSTER[f.char].name;
      el('hp' + i).querySelector<HTMLElement>('i')!.style.background = '#' + ROSTER[f.char].color.toString(16).padStart(6, '0');
    }
    if (changed('hp' + i, f.hp)) {
      el('hp' + i).setAttribute('aria-valuenow', String(f.hp));
      el('hp' + i).querySelector<HTMLElement>('i')!.style.width = f.hp + '%';
    }
    const energy = Math.floor(f.energy);
    if (changed('energy' + i, energy)) {
      el('energy' + i).style.width = energy + '%';
      el('energy' + i).parentElement!.title = 'Energia ' + energy + '/100 · especial custa 30';
    }
    if (changed('wins' + i, f.wins)) el('wins' + i).textContent = '● '.repeat(f.wins) + '○ '.repeat(2 - f.wins);
    const combo = f.comboTimer > 0 ? f.combo : 0;
    if (changed('combo' + i, combo)) el('combo' + i).textContent = combo > 1 ? combo + ' ACERTOS' : '';
  });
  const seconds = Math.ceil(match.timer / 60);
  if (changed('timer', seconds)) el('timer').textContent = String(seconds).padStart(2, '0');
  if (changed('round', match.round)) el('round').textContent = 'ROUND ' + String(match.round).padStart(2, '0');
  const ready = match.fighters[0].energy >= MOVES.special.cost;
  if (changed('ready', ready)) {
    specialButton.dataset.ready = String(ready);
    specialButton.setAttribute('aria-disabled', String(!ready));
  }
  const callout = mode !== 'play' ? '' : match.phase === 'intro' ? String(Math.ceil(match.phaseTime / 60)) :
    match.phase === 'fight' && match.timer > 5940 - 30 ? 'FIGHT!' : match.phase === 'roundEnd' ? (match.winner === null ? 'EMPATE' : `${ROSTER[match.fighters[match.winner]!.char].name} VENCE`) : '';
  if (callout !== lastCallout) { el('callout').textContent = callout; lastCallout = callout; }
}
class Arena extends Phaser.Scene {
  drawStage!: (shift: number) => void;
  shadows!: Phaser.GameObjects.Graphics;
  effects!: Phaser.GameObjects.Graphics;
  bodies!: Record<Character, Phaser.GameObjects.Graphics>;
  preload() { preloadStage(this); preloadBrasa(this); preloadNilo(this); }
  create() {
    this.drawStage = createStage(this);
    this.shadows = this.add.graphics().setDepth(2);
    this.bodies = { nilo: this.add.graphics(), brasa: this.add.graphics() };
    this.effects = this.add.graphics().setDepth(12);
  }
  update(_time: number, delta: number) {
    frames++; measureTime += delta;
    if (measureTime >= 1000) { fps = Math.round(frames * 1000 / measureTime); frames = 0; measureTime = 0;
      el('metrics').textContent = `${fps} FPS nesta máquina · Canvas 2D · 960 × 540 · teclado · sem conexão com o hub`; }
    if (mode === 'play') {
      accumulator += Math.min(delta, 100);
      while (accumulator >= 1000 / 60) {
        const count = match.impacts.length; match.step([controls.read(match), cpu.input(match)]);
        if (match.impacts.length > count) hitSound(match.impacts.at(-1)!.blocked);
        accumulator -= 1000 / 60;
        if (match.phase === 'matchEnd') {
          el('result-title').textContent = match.winner === 0 ? 'VITÓRIA!' : 'A CPU VENCEU';
          el('result-score').textContent = `${match.fighters[0].wins} × ${match.fighters[1].wins} · Um novo duelo começa do zero.`;
          showMode('result'); el('rematch').focus(); break;
        }
      }
    }
    const shift = (match.fighters[0].x + match.fighters[1].x) / 2 - 480;
    this.drawStage(shift);
    paintShadows(this.shadows, match);
    paintEffects(this.effects, match);
    const intro = match.phase === 'intro' ? 1 - match.phaseTime / INTRO_FRAMES : null;
    for (const fighter of match.fighters) {
      const body = this.bodies[fighter.char];
      body.setPosition(fighter.x, 430 - fighter.y).setScale(fighter.facing, 1).setDepth(8);
      if (fighter.char === 'nilo') {
        const won = match.winner !== null && match.fighters[match.winner] === fighter;
        paintNilo(body, fighter, match.tick, intro, won);
      } else {
        paintBrasa(body, fighter, match.tick, intro);
      }
    }
    hud();
  }
}
const game = new Phaser.Game({ type: Phaser.CANVAS, parent: 'stage', width: 960, height: 540,
  backgroundColor: '#101d30', banner: false, audio: { noAudio: true }, scene: Arena,
  fps: { target: 60 }, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH } });
showMode('menu');
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, { __fighters: { get match() { return match; }, get mode() { return mode; }, get fps() { return fps; },
    get renderer() { return game.config.renderType; }, snapshot: () => JSON.parse(JSON.stringify(match)) } });
}
