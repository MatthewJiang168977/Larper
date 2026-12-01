import { readFileSync } from 'fs';
import { join } from 'path';
import * as walk from './walk';

const here = join(__dirname, 'testdata/walk-vectors.json');
const web = join(__dirname, '../../../web/test/walk-vectors.json');
const vectors = JSON.parse(readFileSync(here, 'utf8')) as {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  distanceM: number;
  minutes: number;
}[];

describe('walking estimate', () => {
  it('has the same vectors as the web tests', () => {
    expect(readFileSync(web, 'utf8').replace(/\r\n/g, '\n')).toBe(readFileSync(here, 'utf8').replace(/\r\n/g, '\n'));
  });

  it.each(vectors)('estimates $distanceM m, $minutes min', ({ from, to, distanceM, minutes }) => {
    expect(walk.estimateWalk(from, to)).toEqual({ distanceM, minutes });
  });

  it("uses the web app's constants", () => {
    const source = readFileSync(join(__dirname, '../../../web/lib/walk.ts'), 'utf8');
    for (const name of ['GRID_ROTATION_DEG', 'OFF_GRID_FACTOR', 'WALK_M_PER_MIN', 'CROSSING_ALLOWANCE_S', 'STREET_SPACING_M', 'AVENUE_SPACING_M'] as const) {
      expect([name, Number(new RegExp(`export const ${name} = ([0-9.]+);`).exec(source)?.[1])]).toEqual([name, walk[name]]);
    }
  });
});
