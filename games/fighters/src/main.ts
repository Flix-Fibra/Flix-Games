import Phaser from 'phaser';
import { Cpu, Match, ROSTER, type Character, type Input } from './combat';
import { paintArena, paintEffects, paintFighter } from './art';
import './style.css';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<div class="shell"><header class="masthead"><div class="brand"><b>FLIX</b> FIGHTERS</div><div class="edition">LABORATÓRIO ARCADE / PROTÓTIPO 0.1</div></header>
<section class="arena" aria-label="Arena de combate Estação Aurora"><div id="stage"></div>
<div class="hud"><div><div class="fighter-name"><span id="name0">NILO</span><small>JOGADOR 01</small></div><div class="health" role="meter" aria-label="Vida do jogador" aria-valuemin="0" aria-valuemax="100" id="hp0"><i></i></div><div class="meter" title="Energia"><i id="energy0"></i></div><div class="rounds" id="wins0">○ ○</div></div>
<div class="clock"><small id="round">ROUND 01</small><strong id="timer">99</strong></div>
<div class="right"><div class="fighter-name"><span id="name1">BRASA</span><small>CPU</small></div><div class="health" role="meter" aria-label="Vida da CPU" aria-valuemin="0" aria-valuemax="100" id="hp1"><i></i></div><div class="meter" title="Energia"><i id="energy1"></i></div><div class="rounds" id="wins1">○ ○</div></div></div>
<div class="callout" id="callout" role="status" aria-live="polite"></div><div class="combo" id="combo0"></div><div class="combo cpu" id="combo1"></div><div class="arena-label">ESTAÇÃO AURORA / 18:47</div>
<div class="overlay" id="menu"><div class="eyebrow">ELETRICIDADE CONTRA FOGO</div><h1>FLIX<br><span>FIGHTERS</span></h1><p class="subtitle">Dois rivais. Uma estação. Seu próximo round.</p><div class="choices"><button class="choice" data-character="nilo" aria-pressed="true">NILO<small>Alcance · Eletricidade</small></button><button class="choice" data-character="brasa" aria-pressed="false">BRASA<small>Pressão · Fogo</small></button></div><label class="settings">Adversário <select id="difficulty"><option value="normal">Normal</option><option value="easy">Fácil</option></select></label><button class="primary" id="start">ENTRAR NA ARENA ↗</button></div>
<div class="overlay" id="pause" hidden><div class="eyebrow">RESPIRE. O ROUND ESPERA.</div><h1>PAUSADO</h1><p class="subtitle">O combate para ao sair desta janela.</p><button class="primary" id="resume">CONTINUAR</button><p><button id="back">Escolher personagem</button></p></div>
<div class="overlay" id="result" hidden><div class="eyebrow">FIM DO DUELO</div><h1 id="result-title">VITÓRIA</h1><p class="subtitle" id="result-score"></p><button class="primary" id="rematch">REVANCHE</button><p><button id="select">Escolher personagem</button></p></div></section>
<footer class="footer"><div class="controls"><kbd>A D</kbd> mover <kbd>W</kbd> saltar <kbd>S</kbd> agachar &nbsp; <kbd>J</kbd> soco <kbd>K</kbd> chute <kbd>L</kbd> especial</div><div><button id="pause-button">Pausar</button> <button id="help-button" aria-expanded="false">Comandos +</button></div></footer>
<div class="help" id="help" hidden><b>Defesa:</b> segure Espaço. Segure S + Espaço contra rasteiras. Shift + A/D corre. I esquiva para trás. S + K dá rasteira. J → K → L encadeia golpes após acertar. Especial custa 30 de energia, recuperada ao acertar e com o tempo. Esc pausa; R reinicia o duelo. Primeiro a vencer 2 rounds ganha; empate repete o round. <a href="./PHASER-LICENSE.txt" target="_blank" rel="noopener">Créditos: Phaser 3.90 (MIT)</a>. Personagens e arena originais, arte provisória.</div><p class="mobile-note">Este protótipo requer teclado físico. Controles por toque ainda não disponíveis.</p><p class="metrics" id="metrics">Canvas 2D · resolução 960 × 540 · teclado · sem conexão com o hub</p></div>`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let selected: Character = 'nilo', match = new Match(), cpu = new Cpu(), mode: 'menu' | 'play' | 'pause' | 'result' = 'menu';
let accumulator = 0, frames = 0, measureTime = 0, fps = 0, sound: AudioContext | null = null, muted = false;
const muteButton = document.createElement('button');
muteButton.textContent = 'Som: ligado'; muteButton.setAttribute('aria-pressed', 'false');
el('pause-button').parentElement!.prepend(muteButton);
muteButton.onclick = () => { muted = !muted; muteButton.textContent = muted ? 'Som: desligado' : 'Som: ligado'; muteButton.setAttribute('aria-pressed', String(muted)); };
const keys = new Set<string>(), edges = new Set<string>();
const handled = new Set(['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyL','KeyI','ShiftLeft','ShiftRight','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Escape','KeyR']);
function clearInput() { keys.clear(); edges.clear(); accumulator = 0; }
function showMode(next: typeof mode) {
  mode = next; clearInput();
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
  if (handled.has(e.code)) e.preventDefault();
  if (e.code === 'KeyR' && !e.repeat) { start(); return; }
  if (!keys.has(e.code)) edges.add(e.code); keys.add(e.code);
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
function playerInput(): Input {
  const result: Input = {
    move: Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')),
    jump: edges.has('KeyW') || edges.has('ArrowUp'), crouch: keys.has('KeyS') || keys.has('ArrowDown'),
    block: keys.has('Space'), run: keys.has('ShiftLeft') || keys.has('ShiftRight'), dodge: edges.has('KeyI'),
    attack: edges.has('KeyL') ? 'special' : edges.has('KeyK') ? 'kick' : edges.has('KeyJ') ? 'punch' : undefined,
  }; edges.clear(); return result;
}
function hitSound(blocked: boolean) {
  if (muted || !sound || sound.state !== 'running') return;
  const osc = sound.createOscillator(), gain = sound.createGain(), now = sound.currentTime;
  osc.type = blocked ? 'triangle' : 'sawtooth'; osc.frequency.setValueAtTime(blocked ? 500 : 140, now);
  osc.frequency.exponentialRampToValueAtTime(45, now + 0.08);
  gain.gain.setValueAtTime(0.035, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain).connect(sound.destination); osc.start(); osc.stop(now + 0.1);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
}
let lastCallout = '';
function hud() {
  match.fighters.forEach((f, i) => {
    el(`name${i}`).textContent = ROSTER[f.char].name;
    el(`hp${i}`).setAttribute('aria-valuenow', String(f.hp));
    el(`hp${i}`).querySelector<HTMLElement>('i')!.style.width = `${f.hp}%`;
    el(`hp${i}`).querySelector<HTMLElement>('i')!.style.background = `#${ROSTER[f.char].color.toString(16).padStart(6, '0')}`;
    el(`energy${i}`).style.width = `${f.energy}%`;
    el(`energy${i}`).parentElement!.title = `Energia: ${Math.floor(f.energy)}/100 · especial custa 30`;
    el(`wins${i}`).textContent = `${f.wins > 0 ? '●' : '○'} ${f.wins > 1 ? '●' : '○'}`;
    el(`combo${i}`).textContent = f.combo > 1 && f.comboTimer > 0 ? `${f.combo} ACERTOS` : '';
  });
  el('timer').textContent = String(Math.ceil(match.timer / 60)).padStart(2, '0'); el('round').textContent = `ROUND ${String(match.round).padStart(2, '0')}`;
  const callout = mode !== 'play' ? '' : match.phase === 'intro' ? (match.phaseTime > 35 ? `ROUND ${match.round}` : 'LUTEM!') :
    match.phase === 'roundEnd' ? (match.winner === null ? 'EMPATE' : `${ROSTER[match.fighters[match.winner]!.char].name} VENCE`) : '';
  if (callout !== lastCallout) { el('callout').textContent = callout; lastCallout = callout; }
}
class Arena extends Phaser.Scene {
  background!: Phaser.GameObjects.Graphics; effects!: Phaser.GameObjects.Graphics; bodies!: Phaser.GameObjects.Graphics[];
  create() { this.background = this.add.graphics(); this.effects = this.add.graphics(); this.bodies = [this.add.graphics(), this.add.graphics()]; }
  update(_time: number, delta: number) {
    frames++; measureTime += delta;
    if (measureTime >= 1000) { fps = Math.round(frames * 1000 / measureTime); frames = 0; measureTime = 0;
      el('metrics').textContent = `${fps} FPS nesta máquina · Canvas 2D · 960 × 540 · teclado · sem conexão com o hub`; }
    if (mode === 'play') {
      accumulator += Math.min(delta, 100);
      while (accumulator >= 1000 / 60) {
        const count = match.impacts.length; match.step([playerInput(), cpu.input(match)]);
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
    paintArena(this.background, shift); paintEffects(this.effects, match);
    match.fighters.forEach((f, i) => paintFighter(this.bodies[i]!, f, match.tick)); hud();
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
