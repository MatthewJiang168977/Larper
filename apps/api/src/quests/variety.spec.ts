import { kindsFor, KIND_REST_DAYS, pickVaried, type RecentQuest } from './variety';

const place = (id: string, liked: string[], taste = 0.5, tags = liked) => ({
  id, score: 0.5, taste, tags, reasons: { liked },
});
const was = (daysAgo: number, ...liked: string[]): RecentQuest => ({ daysAgo, tags: liked, liked });

describe('pickVaried', () => {
  const noodles = place('noodles', ['ramen', 'noodles']);
  const tea = place('tea', ['matcha']);
  const vinyl = place('vinyl', ['vinyl']);
  const ranked = [noodles, tea, vinyl];
  const pick = (...recent: RecentQuest[]) => pickVaried(ranked, recent).id;

  it('is the best place when nothing was offered lately', () => expect(pick()).toBe('noodles'));

  it('goes by score, not by order: a place demoted after ranking does not win', () => {
    const demoted = { ...noodles, score: 0.1 };
    expect(pickVaried([demoted, tea, vinyl], []).id).toBe('tea');
    expect(pickVaried([{ ...tea, score: 0.1 }, noodles, vinyl], [was(1, 'ramen')]).id).toBe('vinyl');
    // The last resort too: everything left is one kind.
    expect(pickVaried([demoted, place('second', ['ramen'])], [was(0, 'noodles')]).id).toBe('second');
  });

  it('skips a kind offered yesterday, by any tag of that kind', () => {
    expect(pick(was(1, 'hand-pulled-noodles'))).toBe('tea');
    expect(pick(was(1, 'bubble-tea'), was(2, 'noodles'))).toBe('vinyl');
  });

  it(`rests a kind for ${KIND_REST_DAYS} days, and no longer`, () => {
    expect(pick(was(KIND_REST_DAYS, 'ramen'))).toBe('tea');
    expect(pick(was(KIND_REST_DAYS + 1, 'ramen'))).toBe('noodles');
  });

  it('forgives the oldest day first when their interests run out', () => {
    expect(pick(was(1, 'ramen'), was(2, 'matcha'), was(3, 'vinyl'))).toBe('vinyl');
    expect(pick(was(1, 'matcha'), was(2, 'vinyl'), was(3, 'ramen'))).toBe('noodles');
  });

  it('gives the best place when there is only one kind left', () => {
    expect(pickVaried([noodles, place('second', ['ramen'])], [was(0, 'noodles')]).id).toBe('noodles');
  });

  it('does not swap in a place they have no taste for', () => {
    expect(pickVaried([noodles, place('gym', [], 0, ['combat-sports'])], [was(1, 'ramen')]).id).toBe('noodles');
  });

  it('varies by tag for someone with no taste yet', () => {
    const flat = [place('a', [], 0, ['cafe']), place('b', [], 0, ['park'])];
    expect(pickVaried(flat, [{ daysAgo: 1, tags: ['cafe'], liked: [] }]).id).toBe('b');
  });
});

it('kindsFor reads the liked tags, and every tag only if none is liked', () => {
  expect(kindsFor(['pizza-slice', 'italian', 'late-night'], ['late-night'])).toEqual(['late-night']);
  expect(kindsFor(['pizza-slice', 'italian'], [])).toEqual(['european']);
});
