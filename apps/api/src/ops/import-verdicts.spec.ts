import { parseCalls } from './import-verdicts';

const A = 'cd7ecd91-9540-4a9d-ac91-975e6610c302';
const B = '02e1f771-ab1d-45b6-b60b-95e4f64ff174';
const C = '421abb82-783b-4f49-9b76-07efe425f67b';
const HEAD = 'name,special,overture_id,your_call';

describe('parseCalls', () => {
  it('reads a file saved by a spreadsheet: BOM, CRLF, quoted commas, empty rows', () => {
    const csv = `\uFEFF${HEAD}\r\n"Shop, The","old, ""good""",${A},Great\r\nTwo,x,${B}, bad fit \r\nThree,x,${C},\r\n,,,\r\n`;
    expect(parseCalls(csv)).toEqual({
      calls: [
        { overtureId: A, name: 'Shop, The', verdict: 'great' },
        { overtureId: B, name: 'Two', verdict: 'bad_fit' },
      ],
      blank: 1,
    });
  });

  it('refuses the whole file, and lists every bad row', () => {
    const csv = `${HEAD}\nOne,x,${A},maybe\nTwo,x,not-an-id,great\nThree,x,${B},great\nFour,x,${B},closed`;
    expect(() => parseCalls(csv)).toThrow(/row 2 \(One\): your_call is "maybe"[^]*row 3 \(Two\): no valid overture_id[^]*row 5 \(Four\): .*twice/);
  });

  it.each(['hours', 'note'])('refuses %s: a fact, not a verdict', (said) =>
    expect(() => parseCalls(`${HEAD}\nOne,x,${A},${said}`)).toThrow(/not great/),
  );

  it('needs its two columns', () => expect(() => parseCalls('name,your_call\nx,great')).toThrow(/overture_id and your_call/));
});
