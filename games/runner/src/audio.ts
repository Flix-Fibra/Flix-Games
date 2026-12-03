import Phaser from 'phaser';
import { SPEED_BASE, SPEED_MAX } from './logic';
import type { Chefe } from './progressaoChefes';
import { urlDoRecurso } from './recursosVersionados';

const MUSIC_VOLUME = .42;
const CHAVE_MUSICA = 'flix-runner.musica.v1';
const LEVELS = {
  laser: .46, jet: .56, 'passo-a': .060, 'passo-b': .056, salto: .18,
  pouso: .155, bonus: .32, 'portal-entrada': .42, 'portal-saida': .39, 'portal-boss': .50,
  abate: .30, derrota: .43, deslize: .16,
  'ataques/rei-do-ping-alto': .57, 'ataques/rei-do-ping-terrestre': .59,
  'ataques/regente-da-estatica-alto': .49, 'ataques/regente-da-estatica-terrestre': .56,
  'ataques/escavadeira-cega-alto': .53, 'ataques/escavadeira-cega-terrestre': .55,
  'ataques/caranguejo-submarino-alto': .53, 'ataques/caranguejo-submarino-terrestre': .56,
  'ataques/julya-de-cache-alto': .50, 'ataques/julya-de-cache-terrestre': .54,
  'ataques/porteiro-404-alto': .54, 'ataques/porteiro-404-terrestre': .56,
};
type Cue = keyof typeof LEVELS;
type Sound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;
type Tema = 'corrida' | Chefe;

export function preloadAudio(scene: Phaser.Scene): void {
  for (const cue of Object.keys(LEVELS)) scene.load.audio(cue, 'audio/' + cue + '.wav');
}

/** Um único elemento toca por streaming, inclusive em celulares que só liberam o som pelo gesto inicial. */
class Trilha {
  private readonly audio = new Audio();
  habilitada = true;
  private tema?: Tema;
  private ativa = false;
  private tempoDaCorrida = 0;

  constructor(private readonly game: Phaser.Game) {
    const manager = game.sound;
    try { this.habilitada = localStorage.getItem(CHAVE_MUSICA) !== 'off'; }
    catch { /* No iframe isolado, a escolha vale durante a sessão. */ }
    this.aplicarMudo();
    this.audio.loop = true;
    if (manager instanceof Phaser.Sound.WebAudioSoundManager) {
      const ganho = manager.context.createGain();
      ganho.gain.value = MUSIC_VOLUME;
      const fonte = manager.context.createMediaElementSource(this.audio);
      fonte.connect(ganho).connect(manager.destination);
      game.events.once(Phaser.Core.Events.DESTROY, () => { fonte.disconnect(); ganho.disconnect(); });
    }
    window.addEventListener('pointerup', this.liberar);
    window.addEventListener('keydown', this.liberar);
    game.events.on(Phaser.Core.Events.HIDDEN, this.pausar, this);
    game.events.on(Phaser.Core.Events.PAUSE, this.pausar, this);
    game.events.once(Phaser.Core.Events.DESTROY, () => {
      this.reiniciar();
      window.removeEventListener('pointerup', this.liberar);
      window.removeEventListener('keydown', this.liberar);
    });
  }

  private liberar = (): void => {
    if (this.ativa && this.audio.paused && !document.hidden && !this.game.isPaused)
      void this.audio.play().catch(() => { /* Outro gesto pode liberar o áudio. */ });
  };

  alternar(): void {
    this.habilitada = !this.habilitada;
    this.aplicarMudo();
    if (this.habilitada) this.liberar();
    try { localStorage.setItem(CHAVE_MUSICA, this.habilitada ? 'on' : 'off'); }
    catch { /* O valor em memória também vale nas próximas cenas. */ }
  }

  private aplicarMudo(): void {
    const manager = this.game.sound;
    this.audio.muted = !this.habilitada || (manager instanceof Phaser.Sound.HTML5AudioSoundManager && manager.mute);
  }

  tocar(tema: Tema, velocidade: number): void {
    if (document.hidden || this.game.isPaused) return;
    if (this.tema !== tema) {
      if (this.tema === 'corrida') this.tempoDaCorrida = this.audio.currentTime;
      this.audio.src = urlDoRecurso('audio/' + tema + '.mp3');
      this.audio.currentTime = tema === 'corrida' ? this.tempoDaCorrida : 0;
      this.tema = tema;
      this.ativa = false;
    }
    const manager = this.game.sound;
    if (manager instanceof Phaser.Sound.HTML5AudioSoundManager) {
      this.aplicarMudo();
      this.audio.volume = MUSIC_VOLUME * manager.volume;
    }
    const progresso = Phaser.Math.Clamp((velocidade - SPEED_BASE) / (SPEED_MAX - SPEED_BASE), 0, 1);
    const ritmo = tema === 'corrida' ? 1 + Math.round(progresso * 12) / 100 : 1;
    if (this.audio.playbackRate !== ritmo) this.audio.playbackRate = ritmo;
    if (!this.ativa) {
      this.ativa = true;
      this.liberar();
    }
  }

  pausar(): void {
    this.ativa = false;
    this.audio.pause();
  }

  reiniciar(): void {
    this.pausar();
    this.tema = undefined;
    this.tempoDaCorrida = 0;
    this.audio.removeAttribute('src');
    this.audio.load();
  }
}

const trilhas = new WeakMap<Phaser.Game, Trilha>();
export function trilhaDoJogo(game: Phaser.Game): Trilha | undefined {
  if (game.sound instanceof Phaser.Sound.NoAudioSoundManager) return;
  let trilha = trilhas.get(game);
  if (!trilha) {
    trilha = new Trilha(game);
    trilhas.set(game, trilha);
  }
  return trilha;
}

export function iniciarTrilha(game: Phaser.Game): void {
  trilhaDoJogo(game)?.tocar('corrida', SPEED_BASE);
}

export class RunnerAudio {
  private readonly sounds = new Map<Cue, Sound>();
  private readonly trilha?: Trilha;
  private jetVolume = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const manager = scene.sound;
    if (manager instanceof Phaser.Sound.NoAudioSoundManager) return;
    this.trilha = trilhaDoJogo(scene.game);
    for (const key of Object.keys(LEVELS) as Cue[]) {
      if (scene.cache.audio.exists(key)) this.sounds.set(key, manager.add(key) as Sound);
    }
    scene.game.events.on(Phaser.Core.Events.PAUSE, this.pause, this);
    scene.game.events.on(Phaser.Core.Events.HIDDEN, this.pause, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  play(key: Cue, pitch = 1): void {
    if (!document.hidden && !this.scene.game.isPaused)
      this.sounds.get(key)?.play({ volume: LEVELS[key], rate: pitch });
  }

  jet(thrust: boolean, dt: number): void {
    const motor = this.sounds.get('jet');
    if (!motor) return;
    const target = thrust ? LEVELS.jet : 0;
    this.jetVolume += (target - this.jetVolume) * (1 - Math.exp(-dt * 27));
    if (thrust && !motor.isPlaying) motor.play({ volume: 0, loop: true });
    if (motor.isPlaying) {
      motor.setVolume(this.jetVolume);
      if (!thrust && this.jetVolume < .001) motor.stop();
    }
  }

  music(speed: number, chefe?: Chefe): void {
    this.trilha?.tocar(chefe ?? 'corrida', speed);
  }

  pause(): void {
    this.trilha?.pausar();
    this.jetVolume = 0;
    for (const sound of this.sounds.values()) sound.stop();
  }

  private destroy(): void {
    this.pause();
    this.trilha?.reiniciar();
    this.scene.game.events.off(Phaser.Core.Events.PAUSE, this.pause, this);
    this.scene.game.events.off(Phaser.Core.Events.HIDDEN, this.pause, this);
    for (const sound of this.sounds.values()) sound.destroy();
  }
}
