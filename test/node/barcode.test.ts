import { describe, expect, test } from 'vitest';
import { barcodeForms, normalizeBarcode, shardOf } from '../../shared/barcode.ts';
import type { BarcodeFormat } from '../../shared/barcode.ts';

const code = (r: string, f?: BarcodeFormat) => normalizeBarcode(r, f);

// Appends the GTIN check digit to a body of digits.
function withCheck(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i]);
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return body + String((10 - (sum % 10)) % 10);
}

describe('normalizeBarcode', () => {
  test('UPC-A is padded to 13', () =>
    expect(code('062020000682')).toEqual({ kind: 'product', code: '0062020000682' }));
  test('spaces and dashes are fine', () =>
    expect(code('0 62020-00068 2')).toEqual({ kind: 'product', code: '0062020000682' }));
  test('UPC-E is expanded', () =>
    expect(code('04252614', 'upc_e')).toEqual({ kind: 'product', code: '0042100005264' }));
  test('EAN-8 stays 8', () =>
    expect(code('96385074', 'ean_8')).toEqual({ kind: 'product', code: '96385074' }));
  test('8 digits with no format: EAN-8 first, then UPC-E', () => {
    expect(code('96385074')).toEqual({ kind: 'product', code: '96385074' });
    expect(code('04252614')).toEqual({ kind: 'product', code: '0042100005264' });
  });
  test('UPC-E expansion covers every last-digit rule', () => {
    const cases: [sixDigits: string, upcABody: string][] = [
      ['123450', '01200000345'],
      ['123451', '01210000345'],
      ['123452', '01220000345'],
      ['123453', '01230000045'],
      ['123454', '01234000005'],
      ['123455', '01234500005'],
      ['123459', '01234500009'],
    ];
    for (const [six, body] of cases) {
      const upcA = withCheck(body);
      const upcE = '0' + six + upcA[11];
      expect(code(upcE, 'upc_e')).toEqual({ kind: 'product', code: '0' + upcA });
    }
  });
  test('bad check digit', () => expect(code('062020000683')).toBeNull());
  test('junk', () => {
    for (const r of ['', 'abc', '123', '1'.repeat(20)]) expect(code(r)).toBeNull();
  });
  test('13 digits, 13 format and mismatched format', () => {
    expect(code('0062020000682', 'ean_13')).toEqual({ kind: 'product', code: '0062020000682' });
    expect(code('062020000682', 'ean_8')).toBeNull();
  });
  test('store-printed codes', () => {
    const upcA = withCheck('2' + '1234567890');
    expect(code(upcA)).toEqual({ kind: 'in-store', code: '0' + upcA });
    for (const prefix of ['02', '20', '25', '29']) {
      const ean = withCheck(prefix + '1234567890');
      expect(code(ean)).toEqual({ kind: 'in-store', code: ean });
    }
    const ordinary = withCheck('30' + '1234567890');
    expect(code(ordinary)).toEqual({ kind: 'product', code: ordinary });
  });
});

describe('8-digit codes', () => {
  test('an EAN-8 starting with 2 is in-store', () => {
    const ean8 = withCheck('2' + '123456');
    expect(code(ean8)).toEqual({ kind: 'in-store', code: ean8 });
    expect(code(ean8, 'ean_8')).toEqual({ kind: 'in-store', code: ean8 });
  });
  test('06200077 is valid as EAN-8 and as UPC-E, so both forms come back, first form first', () => {
    const ean8 = { kind: 'product', code: '06200077' };
    const upce = { kind: 'product', code: '0062000000077' };
    expect(barcodeForms('06200077')).toEqual([ean8, upce]);
    expect(barcodeForms('06200077', 'upc_e')).toEqual([upce, ean8]);
    expect(barcodeForms('06200077', 'ean_8')).toEqual([ean8]);
  });
  test('other codes have one form, or none', () => {
    expect(barcodeForms('062020000682')).toEqual([{ kind: 'product', code: '0062020000682' }]);
    expect(barcodeForms('96385074')).toEqual([{ kind: 'product', code: '96385074' }]);
    expect(barcodeForms('123')).toEqual([]);
  });
});

describe('shardOf', () => {
  test('is the last three digits', () => {
    expect(shardOf('0057858072352')).toBe('352');
    expect(shardOf('96385074')).toBe('074');
  });
});
