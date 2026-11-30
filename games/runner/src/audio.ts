import Phaser from 'phaser';
import { SPEED_BASE, SPEED_MAX } from './logic';

const TEMPOS = [128, 132, 136, 140, 144, 148, 152, 156, 160] as const;
const BEATS = 32;
const MUSIC_VOLUME = 0.32;
const LEVELS = {
  laser: .46, jet: .56, 'passo-a': .060, 'passo-b': .056, salto: .18,
  pouso: .155, bonus: .32, portal: .31, abate: .30, derrota: .43, deslize: .16,
};
type Cue = keyof typeof LEVELS;
type Sound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;

export function preloadAudio(scene: Phaser.Scene): void {
  for (const bpm of TEMPOS) scene.load.audio('music-' + bpm, 'audio/music-' + bpm + '.mp3');
  for (const cue of Object.keys(LEVELS)) scene.load.audio(cue, 'audio/' + cue + '.wav');
}

type Phrase = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  bpm: number;
  start: number;
  beat: number;
};

/** All tempo variations have the same 8 bars, key and sample-aligned downbeat. */
export class RunnerAudio {
  private readonly sounds = new Map<Cue, Sound>();
  private readonly web?: Phaser.Sound.WebAudioSoundManager;
  private readonly fallback?: Sound;
  private current?: Phrase;
  private next?: Phrase;
  private savedBeat = 0;
  private jetVolume = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const manager = scene.sound;
    if (manager instanceof Phaser.Sound.NoAudioSoundManager) return;
    for (const key of Object.keys(LEVELS) as Cue[]) {
      if (scene.cache.audio.exists(key)) this.sounds.set(key, manager.add(key) as Sound);
    }
    if (manager instanceof Phaser.Sound.WebAudioSoundManager) this.web = manager;
    else if (scene.cache.audio.exists('music-152')) this.fallback = manager.add('music-152') as Sound;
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

  private beatAt(p: Phrase, time: number): number {
    return (p.beat + Math.max(0, time - p.start) * p.bpm / 60) % BEATS;
  }

  private phrase(bpm: number, when: number, beat: number): Phrase | undefined {
    const buffer = this.scene.cache.audio.get('music-' + bpm) as AudioBuffer | undefined;
    if (!this.web || !buffer) return;
    const ctx = this.web.context;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = Math.min(buffer.duration, BEATS * 60 / bpm);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(MUSIC_VOLUME, when + .012);
    source.connect(gain).connect(this.web.destination);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(when, beat * 60 / bpm);
    return { source, gain, bpm, start: when, beat };
  }

  music(speed: number): void {
    const difficulty = Phaser.Math.Clamp((speed - SPEED_BASE) / (SPEED_MAX - SPEED_BASE), 0, 1);
    const bpm = TEMPOS[Math.round(difficulty * (TEMPOS.length - 1))]!;
    if (document.hidden || this.scene.game.isPaused) return;
    if (!this.web) {
      if (this.fallback?.isPaused) this.fallback.resume();
      else if (this.fallback && !this.fallback.isPlaying)
        this.fallback.play({ volume: MUSIC_VOLUME, loop: true });
      this.fallback?.setRate(bpm / 152);
      return;
    }
    if (this.web.context.state !== 'running') return;
    const now = this.web.context.currentTime;
    if (this.next && this.next.start <= now) {
      this.current = this.next;
      this.next = undefined;
    }
    if (!this.current) {
      this.current = this.phrase(bpm, now, this.savedBeat);
      return;
    }
    if (this.next || this.current.bpm === bpm) return;
    const beat = this.beatAt(this.current, now);
    const downbeat = (Math.floor(beat / 4) + 1) * 4;
    const when = now + (downbeat - beat) * 60 / this.current.bpm;
    this.next = this.phrase(bpm, when, downbeat % BEATS);
    if (this.next) {
      this.current.gain.gain.setValueAtTime(MUSIC_VOLUME, when);
      this.current.gain.gain.linearRampToValueAtTime(0, when + .012);
      this.current.source.stop(when + .013);
    }
  }

  pause(): void {
    if (this.web && this.current) {
      const now = this.web.context.currentTime;
      const active = this.next && this.next.start <= now ? this.next : this.current;
      this.savedBeat = this.beatAt(active, now);
      for (const voice of [this.current, this.next]) voice?.source.stop();
      this.current = this.next = undefined;
    }
    if (this.fallback?.isPlaying) this.fallback.pause();
    this.jetVolume = 0;
    for (const sound of this.sounds.values()) sound.stop();
  }

  private destroy(): void {
    this.pause();
    this.scene.game.events.off(Phaser.Core.Events.PAUSE, this.pause, this);
    this.scene.game.events.off(Phaser.Core.Events.HIDDEN, this.pause, this);
    this.fallback?.destroy();
    for (const sound of this.sounds.values()) sound.destroy();
  }
}
