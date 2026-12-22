// One line of text a user wrote. No imports, so a web test can load this file and check that the
// web app applies the same rules.

// Control characters (Postgres can't store NUL), half surrogate pairs, line separators, and
// the marks that reverse the text around them.
const UNPRINTABLE = /[\p{Cc}\p{Cs}\u2028\u2029\u202A-\u202E\u2066-\u2069]/u;

// Something to see: not only spaces, zero-width characters or blank fillers. (Emoji need the
// zero-width joiner, so those are fine beside a visible one.)
const VISIBLE = /[^\p{Default_Ignorable_Code_Point}\p{Z}\u2800]/u;

/**
 * Length in code points, as Postgres's char_length counts it. Not .length, which counts most
 * emoji as 2. An emoji joined from several (a cook: person + joiner + pan) counts each part.
 */
export const textLength = (s: string): number => [...s].length;

/** What is wrong with an already trimmed line, or null: the end of "<field> ...". */
export function lineProblem(line: string, max: number): string | null {
  if (UNPRINTABLE.test(line)) return "has characters that can't be shown";
  if (!VISIBLE.test(line)) return 'is blank';
  if (textLength(line) > max) return `must be 1 to ${max} characters`;
  return null;
}
