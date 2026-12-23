import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parseRow } from '../../scripts/build-products.ts';

const [headerLine, ...lines] = readFileSync(
  new URL('./fixtures/off-sample.tsv', import.meta.url),
  'utf8',
)
  .trimEnd()
  .split('\n');
const header = headerLine!.split('\t');
const parsed = lines.map((line) => parseRow(header, line));

describe('parseRow on the sample download', () => {
  test('keeps a Canadian product with every field', () => {
    expect(parsed[0]).toEqual({
      code: '0057858072352',
      row: ['Purity Hard Bread', 'Purity', 400, 'b', 'breads'],
    });
  });
  test('skips products not sold in Canada', () => expect(parsed[1]).toBeNull());
  test('skips rows with no name', () => expect(parsed[2]).toBeNull());
  test('blanks out of-range grams, junk Nutri-Score, missing brand and category', () => {
    expect(parsed[3]).toEqual({
      code: '0064100000001',
      row: ['Plain Rice', null, null, null, null],
    });
  });
  test('skips a code that fails its check digit and a row with the wrong tab count', () => {
    expect(parsed[5]).toBeNull();
    expect(parsed[6]).toBeNull();
  });
  test('pads a code that lost its leading zeros and accepts 50,000 grams', () => {
    expect(parsed[7]).toEqual({
      code: '0062020000682',
      row: ['Short Code Cookies', 'Maple', 50000, 'd', 'snacks'],
    });
  });
  test('keeps the product but drops grams above 50,000', () => {
    expect(parsed[4]).toEqual({
      code: '0012345678905',
      row: ['Giant Sack', 'Mill', null, 'e', 'flours'],
    });
  });
  test('names with quotes and odd characters pass through untouched', () => {
    const odd = 'He said "hi" \u00e9\u2603 C:\\temp';
    const line = ['0012345678905', odd, '', '1', '', '', 'en:canada', ''].join('\t');
    expect(parseRow(header, line)?.row[0]).toBe(odd);
    expect(parseRow(header, line)?.row[2]).toBe(1);
  });
  test('skips in-store codes', () => {
    const line = ['0212345000009', 'Deli Ham', '', '', '', '', 'en:canada', ''].join('\t');
    expect(parseRow(header, line)).toBeNull();
  });
  test('an ice cream sold by volume is weighed at 0.54 kg per litre', () => {
    expect(parsed[8]).toEqual({
      code: '0681001234566',
      row: ['Vanilla Ice Cream', 'Scoops', 945, 'c', 'ice-creams'],
    });
  });
  test('a missing column fails with its name', () => {
    expect(() => parseRow(['code', 'product_name'], 'x\ty')).toThrow('brands');
  });
});
