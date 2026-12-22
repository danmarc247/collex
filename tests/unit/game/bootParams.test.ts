import { describe, expect, it } from 'vitest';
import { readBootParams } from '../../../src/game/boot/params';

const DEFAULTS = {
  testMode: false,
  useSaves: true,
  forceWebGL: false,
  seed: 1,
  scene: null,
  depth: null,
  zone: null,
  quality: null,
  collapsePreview: false,
  testTitle: false,
  worldUiNarrative: false,
};

describe('start settings from the page address', () => {
  it('uses the normal game when the address has no settings', () => {
    expect(readBootParams('')).toEqual(DEFAULTS);
  });

  it('reads the address that the automated tests use', () => {
    expect(readBootParams('?test=1&seed=7&scene=tenement&forceWebGL=1')).toEqual({
      ...DEFAULTS,
      testMode: true,
      useSaves: false,
      seed: 7,
      scene: 'tenement',
      forceWebGL: true,
    });
  });

  it('ignores the stored character in test mode unless save=1 asks for it', () => {
    expect(readBootParams('?test=1').useSaves).toBe(false);
    expect(readBootParams('?test=1&save=1').useSaves).toBe(true);
    expect(readBootParams('?save=0').useSaves).toBe(true);
  });

  it.each([
    ['', 1],
    ['0', 1],
    ['abc', 1],
    ['12.9', 12],
    ['-4', -4],
  ])('turns seed "%s" into %i', (raw, seed) => {
    expect(readBootParams(`?seed=${raw}`).seed).toBe(seed);
  });

  it.each([
    ['', null],
    ['x', null],
    ['-2', 0],
    ['0', 0],
    ['3', 3],
  ])('turns depth "%s" into %s', (raw, depth) => {
    expect(readBootParams(`?depth=${raw}`).depth).toBe(depth);
  });

  it.each(['reference', 'hub', 'tenement', 'foundry', 'stacks'])('accepts the scene %s', (scene) => {
    expect(readBootParams(`?scene=${scene}`).scene).toBe(scene);
  });

  it('drops a scene and a quality it does not know', () => {
    expect(readBootParams('?scene=moon&quality=auto')).toEqual(DEFAULTS);
  });

  it.each(['minimal', 'low', 'mid', 'high', 'ultra'])('accepts the quality %s', (quality) => {
    expect(readBootParams(`?quality=${quality}`).quality).toBe(quality);
  });

  it('takes the zone from "zone" first and from "tileset" second', () => {
    expect(readBootParams('?zone=a&tileset=b').zone).toBe('a');
    expect(readBootParams('?tileset=b').zone).toBe('b');
    expect(readBootParams('?zone=&tileset=b').zone).toBe('');
  });

  it('switches the previews on only for the value 1', () => {
    expect(readBootParams('?collapse=1&worldUiNarrative=1')).toEqual({
      ...DEFAULTS,
      collapsePreview: true,
      worldUiNarrative: true,
    });
    expect(readBootParams('?collapse=true&worldUiNarrative=yes&test=true&forceWebGL=on')).toEqual(DEFAULTS);
  });
});
it('allows a title screen fixture only in test mode', () => {
  expect(readBootParams('?title=1').testTitle).toBe(false);
  expect(readBootParams('?test=1&title=1').testTitle).toBe(true);
});

it('resolves sector gallery links without redirecting regular play', () => {
  expect(readBootParams('?test=1&scene=sector&tileset=corroded_noir')).toMatchObject({
    scene: 'tenement',
    zone: 'corroded_noir',
  });
  expect(readBootParams('?test=1&scene=sector&tileset=amber_dew').scene).toBe('foundry');
  expect(readBootParams('?scene=sector').scene).toBeNull();
});
