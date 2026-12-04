import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import labels from '../animation-presets.json';
import { ROSTER } from './combat';
import { fighterArt } from './roster-art';
import { brasaClips } from './brasa-clips';
import { niloClips } from './nilo';

const dir = fileURLToPath(new URL('..', import.meta.url));
const actions = Object.keys(labels);
const json = (path) => JSON.parse(readFileSync(dir + '/' + path, 'utf8'));

describe('roster animation presets', () => {
  it('requires every playable character to implement every preset', () => {
    expect(Object.keys(fighterArt).sort()).toEqual(Object.keys(ROSTER).sort());
    for (const char of Object.keys(ROSTER)) {
      const clips = fighterArt[char].presets;
      expect(Object.keys(clips).sort()).toEqual([...actions].sort());
      for (const action of actions) expect(clips[action].length, char + '/' + action).toBeGreaterThan(0);
    }
  });

  it('ships one separate source for every Nilo frame and registers it on the right action sheet', () => {
    const atlas = json('public/art/nilo/clips/atlas.json');
    expect(atlas.textures.map(t => t.image).sort()).toEqual(actions.map(a => a + '.webp').sort());
    for (const action of actions) {
      const clip = niloClips[action];
      const texture = atlas.textures.find(t => t.image === action + '.webp');
      expect(existsSync(dir + '/public/art/nilo/clips/' + texture.image)).toBe(true);
      expect(texture.frames.map(f => f.filename)).toEqual(clip);
      const files = readdirSync(dir + '/art-source/nilo/frames/' + action).sort();
      expect(files.map(f => action + '/' + f.replace('.webp', ''))).toEqual(clip);
      for (const {pivot, frame} of texture.frames) {
        expect(frame.w).toBeGreaterThan(8);
        expect(frame.h).toBeGreaterThan(8);
        expect(pivot.x).toBeGreaterThanOrEqual(0);
        expect(pivot.x).toBeLessThanOrEqual(1);
        expect(pivot.y).toBe(1);
      }
    }
  });

  it('resolves the Brasa presets against her existing action art', () => {
    const motion = json('public/art/brasa/motion.json').frames;
    const footwork = json('public/art/brasa/footwork.json').frames;
    for (const clip of Object.values(brasaClips)) {
      for (const frame of clip) {
        if (typeof frame === 'string') expect(footwork[frame], frame).toBeDefined();
        else if (frame >= 18) expect(motion[String(frame - 18)], String(frame)).toBeDefined();
        else expect(frame).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
