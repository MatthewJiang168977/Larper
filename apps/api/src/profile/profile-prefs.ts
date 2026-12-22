import { BadRequestException } from '@nestjs/common';

// What a user can save on their profile, and the strict check PUT /me/profile runs on it.
// The body replaces everything, so every field is required and an unknown one is refused: a
// client that forgets `drawing` gets a 400, not an erased drawing. null clears a field.

/**
 * Prompt ids, each beside the owner's wording, which the web app shows. Ids are permanent: saved
 * answers point at them, so never rename one or reuse it for another question.
 */
export const PROMPT_IDS = [
  'best-seat', // the best seat in the city is…
  'cross-a-bridge', // i will cross a bridge for…
  // Borough only: the web app's hint asks for no more than that. Answers are free text, so
  // nothing here can check it.
  'gatekeeping', // a place i'm gatekeeping (borough only)
  'my-order', // my order, and don't judge me
  'peaked-at', // i peaked at…
  'hill-to-die-on', // the hill i'll die on
  'perfect-thursday', // a perfect thursday ends at…
  'ask-me-about', // ask me about the time i…
] as const;
export const MBTI_TYPES = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP',
] as const;
export const STAR_SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;
export const DRAWING_STYLES = ['wobbly', 'paper'] as const;
export const DRAWING_TOOLS = ['pen', 'eraser'] as const;

export const CLASS_LINE_MAX = 40;
export const PROMPTS_MAX = 3;
export const ANSWER_MAX = 120;
/** Points are whole numbers on a square canvas of 0..1000; widths are in the same units. */
export const CANVAS_MAX = 1000;
export const STROKE_WIDTH_MAX = 200;
export const DRAWING_MAX_BYTES = 64 * 1024;

export interface PromptAnswer {
  id: (typeof PROMPT_IDS)[number];
  answer: string;
}
export interface Stroke {
  tool: (typeof DRAWING_TOOLS)[number];
  width: number;
  points: [x: number, y: number][];
}
export interface Drawing {
  style: (typeof DRAWING_STYLES)[number];
  strokes: Stroke[];
}
export interface ProfilePrefs {
  classLine: string | null;
  prompts: PromptAnswer[];
  mbti: (typeof MBTI_TYPES)[number] | null;
  starSign: (typeof STAR_SIGNS)[number] | null;
  drawing: Drawing | null;
}

export const NO_PREFS: ProfilePrefs = { classLine: null, prompts: [], mbti: null, starSign: null, drawing: null };

/** The body as clean prefs, rebuilt field by field. Throws a 400 naming the first problem. */
export function parsePrefs(body: unknown): ProfilePrefs {
  const o = object(body, 'the body', ['classLine', 'prompts', 'mbti', 'starSign', 'drawing']);
  return {
    classLine: o.classLine === null ? null : text(o.classLine, 'classLine', CLASS_LINE_MAX),
    prompts: parsePrompts(o.prompts),
    mbti: o.mbti === null ? null : oneOf(o.mbti, MBTI_TYPES, 'mbti'),
    starSign: o.starSign === null ? null : oneOf(o.starSign, STAR_SIGNS, 'starSign'),
    drawing: o.drawing === null ? null : parseDrawing(o.drawing),
  };
}

function parsePrompts(value: unknown): PromptAnswer[] {
  const prompts = array(value, 'prompts').map((p, i) => {
    const at = `prompts[${i}]`;
    const o = object(p, at, ['id', 'answer']);
    return { id: oneOf(o.id, PROMPT_IDS, `${at}.id`), answer: text(o.answer, `${at}.answer`, ANSWER_MAX) };
  });
  if (prompts.length > PROMPTS_MAX) refuse(`prompts can hold at most ${PROMPTS_MAX}`);
  if (new Set(prompts.map((p) => p.id)).size !== prompts.length) refuse('prompts has the same prompt twice');
  return prompts;
}

function parseDrawing(value: unknown): Drawing {
  const o = object(value, 'drawing', ['style', 'strokes']);
  const style = oneOf(o.style, DRAWING_STYLES, 'drawing.style');
  const strokes = array(o.strokes, 'drawing.strokes').map((s, i): Stroke => {
    const at = `drawing.strokes[${i}]`;
    const stroke = object(s, at, ['tool', 'width', 'points']);
    const points = array(stroke.points, `${at}.points`).map((p): [number, number] => {
      if (!Array.isArray(p) || p.length !== 2) refuse(`${at}.points must be [x, y] pairs`);
      return [int(p[0], 0, CANVAS_MAX, `${at}.points`), int(p[1], 0, CANVAS_MAX, `${at}.points`)];
    });
    if (!points.length) refuse(`${at}.points is empty`);
    return {
      tool: oneOf(stroke.tool, DRAWING_TOOLS, `${at}.tool`),
      width: int(stroke.width, 1, STROKE_WIDTH_MAX, `${at}.width`),
      points,
    };
  });
  if (!strokes.length) refuse('drawing.strokes is empty (send drawing: null to remove the drawing)');
  if (Buffer.byteLength(JSON.stringify(strokes)) > DRAWING_MAX_BYTES) refuse('drawing is over 64 KB');
  return { style, strokes };
}

function refuse(message: string): never {
  throw new BadRequestException(message);
}

function object(value: unknown, name: string, keys: readonly string[]): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) refuse(`${name} must be an object`);
  const o = value as Record<string, unknown>;
  for (const k of keys) if (!Object.hasOwn(o, k)) refuse(`${name} is missing ${k}`);
  if (Object.keys(o).length !== keys.length) refuse(`${name} can only hold ${keys.join(', ')}`);
  return o;
}

function array(value: unknown, name: string): unknown[] {
  if (!Array.isArray(value)) refuse(`${name} must be an array`);
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  if (!allowed.includes(value as T)) refuse(`${name} must be one of ${allowed.join(', ')}`);
  return value as T;
}

function int(value: unknown, min: number, max: number, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    refuse(`${name} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

// Control characters (Postgres can't store NUL), half surrogate pairs, line separators, and
// the marks that reverse the text around them.
const UNPRINTABLE = /[\p{Cc}\p{Cs}\u2028\u2029\u202A-\u202E\u2066-\u2069]/u;

// Something to see: not only spaces, zero-width characters or blank fillers. (Emoji need the
// zero-width joiner, so those are fine beside a visible one.)
const VISIBLE = /[^\p{Default_Ignorable_Code_Point}\p{Z}\u2800]/u;

/** One trimmed line. Length is in code points, as Postgres's char_length counts it. */
function text(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string') refuse(`${name} must be text`);
  const line = value.trim();
  if (UNPRINTABLE.test(line)) refuse(`${name} has characters that can't be shown`);
  if (!VISIBLE.test(line)) refuse(`${name} is blank`);
  const length = [...line].length;
  if (length > max) refuse(`${name} must be 1 to ${max} characters`);
  return line;
}
