import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import { textLength } from '../text/one-line';
import { parseStickerSave } from './sticker-save';
import { EXTRA_TYPES, PLACE_TYPES, PLACE_TYPE_TAGS, STICKER_TYPES, placeTypeOf } from './sticker-types';

const SRC = join(__dirname, '..');

describe('sticker types', () => {
  const yaml = readFileSync(join(SRC, '../../../workers/internal/taxonomy/taxonomy.yaml'), 'utf8');
  // "- { id: 0, tag: matcha, ... }" or, for a long entry, "- id: 101" with "tag: historic" below.
  const taxonomy = [...yaml.matchAll(/^\s*(?:- \{ id: \d+,\s*)?tag: ([\w-]+)/gm)].map((m) => m[1]);

  it('has 30 place types and 12 extras, all different', () => {
    expect([PLACE_TYPES.length, EXTRA_TYPES.length, new Set(STICKER_TYPES).size]).toEqual([30, 12, 42]);
  });

  it('gives every tag in the taxonomy exactly one place type', () => {
    expect(taxonomy).toHaveLength(yaml.split('\n').filter((l) => /^\s*-?[\s{]*id:/.test(l)).length);
    expect(PLACE_TYPE_TAGS.flatMap(([, tags]) => [...tags]).sort()).toEqual([...taxonomy].sort());
  });

  it('never gives an extra', () => {
    for (const tag of [...taxonomy, ...EXTRA_TYPES]) expect(EXTRA_TYPES).not.toContain(placeTypeOf([tag]));
  });

  it.each([
    [['izakaya', 'ramen'], 'noodles'], // the first row wins, not the place's first tag
    [['korean', 'late-night', 'karaoke'], 'disco'],
    [['tacos'], 'taco'], // stored even though its art is not drawn yet
    [['late-night'], 'star'],
    [['a-tag-from-next-year'], 'star'],
    [[], 'star'],
  ])('%j gives %s', (tags, type) => {
    expect(placeTypeOf(tags)).toBe(type);
  });
});

describe('parseStickerSave', () => {
  it('keeps a missing field apart from a null one', () => {
    expect(parseStickerSave({})).toEqual({});
    expect(parseStickerSave({ type: null, caption: null, position: null })).toEqual({ type: null, caption: null, position: null });
  });

  it('takes a sticker, a trimmed caption and a position', () => {
    expect(parseStickerSave({ type: 'frog-mode', caption: '  worth the line <b>  ', position: { x: 0, y: 0.123456 } })).toEqual({
      type: 'frog-mode',
      caption: 'worth the line <b>',
      position: { x: 0, y: 0.1235 },
    });
  });

  it('counts an emoji as one character, as Postgres does', () => {
    expect(textLength('🍜'.repeat(140))).toBe(140);
    expect(parseStickerSave({ caption: '🍜'.repeat(140) }).caption).toHaveLength(280);
    expect(() => parseStickerSave({ caption: '🍜'.repeat(141) })).toThrow('caption must be 1 to 140 characters');
    expect(parseStickerSave({ caption: 'a'.repeat(140) }).caption).toHaveLength(140);
    expect(() => parseStickerSave({ caption: 'a'.repeat(141) })).toThrow(BadRequestException);
  });

  const inside = (kind: string, chars: string[]) => chars.map((c): [string, unknown] => [`${kind} ${JSON.stringify(c)}`, { caption: `a${c}b` }]);
  const alone = (chars: string[]) => chars.map((c): [string, unknown] => [`the blank ${JSON.stringify(c)}`, { caption: c }]);
  it.each<[string, unknown]>([
    ['not an object', 'x'],
    ['no body', undefined],
    ['a list', []],
    ['an unknown field', { rotation: 3 }],
    ['an unknown type', { type: 'photobooth' }],
    ['an inherited name', { type: 'toString' }],
    ['a list as type', { type: ['star'] }],
    ['a caption that is not text', { caption: 5 }],
    ...inside('the line break', ['\n', '\r', '\v', '\f', '\u0085', '\u2028', '\u2029']),
    ...inside('the character', ['\0', '\t', '\u001b', '\u007f', '\u202e', '\ud83c']),
    ...alone(['', '   ', '\u00a0', '\u3000', '\u200b', '\u200d', '\u2800', '\u3164', '\ufe0f', '\u{e0020}']),
    ['a position off the page', { position: { x: 1.01, y: 0 } }],
    ['a negative position', { position: { x: 0, y: -0.1 } }],
    ['half a position', { position: { x: 0.5 } }],
    ['a position with more in it', { position: { x: 0, y: 0, z: 0 } }],
    ['a position as text', { position: { x: '0', y: '0' } }],
  ])('refuses %s', (_name, body) => {
    expect(() => parseStickerSave(body)).toThrow(BadRequestException);
  });
});

// Captions never reach picks, events, reports or email: no other file may read the table.
it('only the sticker code and the export read kept_stickers', () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
  expect(files.length).toBeGreaterThan(50);
  const readers = files.filter((f) => readFileSync(join(SRC, f), 'utf8').includes('kept_stickers'));
  expect(readers.map((f) => relative('.', f).replace(/\\/g, '/')).sort()).toEqual(['privacy/data-export.ts', 'stickers/stickers.service.ts']);
});
