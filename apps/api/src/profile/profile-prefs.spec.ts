import { BadRequestException } from '@nestjs/common';
import { DRAWING_MAX_BYTES, NO_PREFS, PROMPT_IDS, parsePrefs } from './profile-prefs';

const stroke = { tool: 'pen', width: 4, points: [[0, 0], [1000, 1000]] };
const full = {
  classLine: 'level 3 noodle hunter',
  prompts: [{ id: 'my-order', answer: 'the special' }, { id: 'best-seat', answer: 'a stairwell' }],
  mbti: 'INFP',
  starSign: 'pisces',
  drawing: { style: 'paper', strokes: [stroke, { tool: 'eraser', width: 30, points: [[5, 5]] }] },
};
const drawing = (d: unknown) => ({ ...full, drawing: d });
const strokes = (...s: unknown[]) => drawing({ style: 'wobbly', strokes: s });

describe('PROMPT_IDS', () => {
  it('are the eight permanent ids: saved answers point at them, so none is renamed or reused', () => {
    expect([...PROMPT_IDS].sort()).toEqual([
      'ask-me-about',
      'best-seat',
      'cross-a-bridge',
      'gatekeeping',
      'hill-to-die-on',
      'my-order',
      'peaked-at',
      'perfect-thursday',
    ]);
  });
});

describe('parsePrefs', () => {
  it('accepts a full body and an empty one, unchanged', () => {
    expect(parsePrefs(full)).toEqual(full);
    expect(parsePrefs(NO_PREFS)).toEqual(NO_PREFS);
  });

  it('trims text and counts characters as people do', () => {
    expect(parsePrefs({ ...full, classLine: '  hi  ' }).classLine).toBe('hi');
    expect(parsePrefs({ ...full, classLine: '🍜'.repeat(40) }).classLine).toHaveLength(80);
    expect(parsePrefs({ ...full, classLine: '👩‍🍳' }).classLine).toBe('👩‍🍳'); // a joined emoji
    expect(parsePrefs({ ...full, classLine: '<b>hi</b>' }).classLine).toBe('<b>hi</b>'); // text: the web app escapes it
  });

  it.each<[string, unknown]>([
    ['no body', undefined],
    ['an array', []],
    ['a forgotten drawing', { classLine: null, prompts: [], mbti: null, starSign: null }],
    ['a birthday', { ...full, birthday: '2000-01-01' }],
    ['a class line of 41', { ...full, classLine: 'x'.repeat(41) }],
    ['an empty class line', { ...full, classLine: '   ' }],
    ['only a zero-width space', { ...full, classLine: '\u200b' }],
    ['only a word joiner', { ...full, classLine: '\u2060' }],
    ['only a Hangul filler', { ...full, classLine: '\u3164' }],
    ['a class line that is not text', { ...full, classLine: 7 }],
    ['a line break', { ...full, classLine: 'a\nb' }],
    ['NUL', { ...full, classLine: 'a\u0000b' }],
    ['half an emoji', { ...full, classLine: 'a\ud83c' }],
    ['reversed text', { ...full, classLine: 'a\u202eb' }],
    ['four prompts', { ...full, prompts: ['my-order', 'best-seat', 'cross-a-bridge', 'peaked-at'].map((id) => ({ id, answer: 'x' })) }],
    ['a repeated prompt', { ...full, prompts: [full.prompts[0], full.prompts[0]] }],
    ['an unknown prompt', { ...full, prompts: [{ id: 'nope', answer: 'x' }] }],
    ['an answer of 121', { ...full, prompts: [{ id: 'best-seat', answer: 'x'.repeat(121) }] }],
    ['an extra prompt field', { ...full, prompts: [{ id: 'best-seat', answer: 'x', html: '<b>' }] }],
    ['prompts: null', { ...full, prompts: null }],
    ['an unknown MBTI', { ...full, mbti: 'infp' }],
    ['an unknown star sign', { ...full, starSign: 'ophiuchus' }],
    ['a drawing as SVG', drawing('<svg onload=alert(1)>')],
    ['a drawing as an image', drawing({ style: 'paper', image: 'data:image/png;base64,AAAA' })],
    ['a drawing with extra fields', drawing({ style: 'paper', strokes: [stroke], svg: '<svg/>' })],
    ['an unknown style', drawing({ style: 'glossy', strokes: [stroke] })],
    ['no strokes', strokes()],
    ['an unknown tool', strokes({ ...stroke, tool: 'spray' })],
    ['a color on a stroke', strokes({ ...stroke, color: 'red' })],
    ['a stroke with no points', strokes({ ...stroke, points: [] })],
    ['a point of three', strokes({ ...stroke, points: [[1, 2, 3]] })],
    ['a point off the canvas', strokes({ ...stroke, points: [[0, 1001]] })],
    ['a negative point', strokes({ ...stroke, points: [[-1, 0]] })],
    ['a fraction', strokes({ ...stroke, points: [[0.5, 0]] })],
    ['numbers as text', strokes({ ...stroke, points: [['1', '2']] })],
    ['a null coordinate (how JSON sends NaN)', strokes({ ...stroke, points: [[null, 0]] })],
    ['a zero width', strokes({ ...stroke, width: 0 })],
    ['a huge width', strokes({ ...stroke, width: 201 })],
  ])('refuses %s', (_name, body) => {
    expect(() => parsePrefs(body)).toThrow(BadRequestException);
  });

  it('takes a drawing of exactly 64 KB and refuses one byte more', () => {
    const points: number[][] = [];
    const s = [{ tool: 'pen', width: 1, points }];
    const size = () => Buffer.byteLength(JSON.stringify(s));
    // "[0,0]," is six bytes a point; then one longer number at a time up to the limit.
    for (let left = DRAWING_MAX_BYTES - size(); left >= 12; left -= 6) points.push([0, 0]);
    for (let i = 0; size() < DRAWING_MAX_BYTES; i++) points[i][0] = 10;
    expect(size()).toBe(DRAWING_MAX_BYTES);
    expect(parsePrefs(strokes(...s)).drawing?.strokes).toEqual(s);
    points[points.length - 1][0] = 10;
    expect(size()).toBe(DRAWING_MAX_BYTES + 1);
    expect(() => parsePrefs(strokes(...s))).toThrow('64 KB');
  });
});
