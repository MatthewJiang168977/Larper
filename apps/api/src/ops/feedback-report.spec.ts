import { byCategory, byTag, FeedbackQuest, render } from './feedback-report';

const quest = (category: string | null, tags: string[], over: Partial<FeedbackQuest> = {}): FeedbackQuest => ({
  category,
  tags,
  status: 'offered',
  skipReason: null,
  accepted: false,
  worthIt: null,
  wasOpen: null,
  ...over,
});

const quests = [
  quest('junkyard', ['thrift'], { status: 'skipped', skipReason: 'not_my_thing' }),
  quest('junkyard', ['thrift'], { status: 'skipped' }),
  quest('junkyard', ['thrift'], { status: 'skipped', skipReason: 'unstated', accepted: true }),
  quest('second_hand_store', ['thrift', 'antiques'], { status: 'completed', accepted: true, worthIt: 'yes', wasOpen: true }),
  quest('cafe', ['cafe'], { status: 'skipped', skipReason: 'closed', accepted: true }),
  quest('cafe', ['cafe'], { status: 'completed', accepted: true, worthIt: 'no', wasOpen: false }),
  quest('cafe', ['cafe'], { status: 'skipped', skipReason: 'too_far' }),
  quest('cafe', ['cafe'], { status: 'skipped', skipReason: 'not_today', accepted: true }),
  quest(null, [], { status: 'expired' }),
];

describe('feedback report', () => {
  it('counts skip reasons, was-it-open and worth-it by leaf category, most offered first', () => {
    const rows = byCategory(quests);
    expect(rows.map((r) => r.key)).toEqual(['cafe', 'junkyard', '(none)', 'second_hand_store']);
    expect(rows[0]).toMatchObject({ offered: 4, accepted: 3, checkedIn: 1, closed: 1, tooFar: 1, notToday: 1, wasntOpen: 1, open: 0, no: 1 });
    expect(rows[1]).toMatchObject({ offered: 3, accepted: 1, checkedIn: 0, notMyThing: 1, skip: 1, unstated: 1 });
    expect(rows[2]).toMatchObject({ offered: 1, skip: 0, unstated: 0 }); // expired is not a skip
  });

  it('counts a quest once under each of its tags', () => {
    const rows = byTag(quests);
    expect(rows.find((r) => r.key === 'thrift')).toMatchObject({ offered: 4, checkedIn: 1, yes: 1, open: 1 });
    expect(rows.find((r) => r.key === 'antiques')).toMatchObject({ offered: 1, yes: 1 });
    expect(byTag([quest('cafe', ['cafe', 'cafe'])])[0].offered).toBe(1);
  });

  it('renders both tables and says how many rows the minimum hid', () => {
    const out = render(quests, 90, 2, 3).join('\n');
    expect(out).toContain('Quests: 9.');
    expect(out).toMatch(/junkyard\s+3\s+1\s+0\s+1\s+1\s+1\s+0/);
    expect(out).toContain('(2 more with fewer than 3 offers)'); // categories: (none), second_hand_store
    expect(out).not.toContain('antiques');
  });

  it('renders with no quests', () => {
    expect(render([], 90, 0, 1).join('\n')).toContain('Quests: 0.');
  });
});
