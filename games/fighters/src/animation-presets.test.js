import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import labels from '../animation-presets.json';
import { ROSTER, SPECIAL_PALMS } from './combat';
import { fighterArt } from './roster-art';

const dir = fileURLToPath(new URL('..', import.meta.url));
const actions = Object.keys(labels);
const json = (path) => JSON.parse(readFileSync(dir + '/' + path, 'utf8'));

describe('roster animation presets', () => {
  it('requires every playable character to implement every preset', () => {
    expect(Object.keys(fighterArt).sort()).toEqual(Object.keys(ROSTER).sort());
    for (const char of Object.keys(ROSTER)) {
      const clips = fighterArt[char].presets;
      expect(Object.keys(SPECIAL_PALMS[char]).sort()).toEqual(['airborne', 'crouching', 'standing']);
      expect(clips.special.length % 3).toBe(0);
      expect(clips.special.length / 3).toBeGreaterThanOrEqual(3);
      expect(Object.keys(clips).sort()).toEqual([...actions].sort());
      for (const action of actions) expect(clips[action].length, char + '/' + action).toBeGreaterThan(0);
    }
  });

  it.each(Object.keys(ROSTER))('ships separate registered frames covering every preset for %s', character => {
    const atlas = json('public/art/' + character + '/clips/atlas.json');
    expect(atlas.textures.map(t => t.image).sort()).toEqual(actions.map(a => a + '.webp').sort());
    for (const action of actions) {
      const clip = fighterArt[character].presets[action];
      const texture = atlas.textures.find(t => t.image === action + '.webp');
      expect(existsSync(dir + '/public/art/' + character + '/clips/' + texture.image)).toBe(true);
      expect(texture.frames.map(f => f.filename)).toEqual(clip);
      const files = readdirSync(dir + '/art-source/' + character + '/frames/' + action).sort();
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

});
