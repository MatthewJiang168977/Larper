import { BadRequestException } from '@nestjs/common';
import { lineProblem } from '../text/one-line';
import { CAPTION_MAX, isStickerType, type StickerType } from './sticker-types';

/** The sticker's center, as fractions of the page. */
export interface Position {
  x: number;
  y: number;
}
/** What is kept from a visit. type null: the sticker was skipped or removed. */
export interface KeptSticker {
  type: StickerType | null;
  caption: string | null;
  position: Position | null;
}
/**
 * The body of PUT /quests/:id/sticker. A missing field stays as stored; null clears it. On a
 * visit's first save, a missing type makes the server give the place's sticker, so a caption
 * saved after skipping the sticker must send type: null.
 */
export type StickerSave = Partial<KeptSticker>;

const FIELDS = ['type', 'caption', 'position'];

/** The body as a clean save. Throws a 400 naming the first problem, never quoting the caption. */
export function parseStickerSave(body: unknown): StickerSave {
  const o = object(body, 'the body');
  if (Object.keys(o).some((k) => !FIELDS.includes(k))) refuse(`the body can only hold ${FIELDS.join(', ')}`);
  return {
    ...(o.type !== undefined && { type: o.type === null ? null : parseType(o.type) }),
    ...(o.caption !== undefined && { caption: o.caption === null ? null : parseCaption(o.caption) }),
    ...(o.position !== undefined && { position: o.position === null ? null : parsePosition(o.position) }),
  };
}

function parseType(value: unknown): StickerType {
  if (!isStickerType(value)) refuse('type is not a sticker');
  return value;
}

function parseCaption(value: unknown): string {
  if (typeof value !== 'string') refuse('caption must be text');
  const caption = value.trim();
  const problem = lineProblem(caption, CAPTION_MAX);
  if (problem) refuse(`caption ${problem}`);
  return caption;
}

function parsePosition(value: unknown): Position {
  const o = object(value, 'position');
  if (Object.keys(o).length !== 2) refuse('position can only hold x, y');
  return { x: fraction(o.x, 'x'), y: fraction(o.y, 'y') };
}

// Four decimals: finer than a pixel, and stored exactly as answered.
function fraction(value: unknown, name: string): number {
  if (typeof value !== 'number' || !(value >= 0 && value <= 1)) refuse(`position.${name} must be a number from 0 to 1`);
  return Math.round(value * 10_000) / 10_000;
}

function object(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) refuse(`${name} must be an object`);
  return value as Record<string, unknown>;
}

function refuse(message: string): never {
  throw new BadRequestException(message);
}
