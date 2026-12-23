export type BarcodeFormat = 'ean_13' | 'ean_8' | 'upc_a' | 'upc_e';
export type ProductRow = [
  name: string,
  brand: string | null,
  grams: number | null,
  nutriScore: 'a' | 'b' | 'c' | 'd' | 'e' | null,
  category: string | null,
];

export type Barcode = { kind: 'product'; code: string } | { kind: 'in-store'; code: string };

function hasValidCheckDigit(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length - 1; i++) {
    const digit = Number(digits[digits.length - 2 - i]);
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

// Expands 8 digits (number system, six digits, check digit) to the 12-digit UPC-A they stand for.
function expandUpcE(digits: string): string | null {
  if (digits[0] !== '0' && digits[0] !== '1') return null;
  const [d1, d2, d3, d4, d5, d6] = digits.slice(1, 7);
  const body =
    d6 <= '2'
      ? `${d1}${d2}${d6}00` + `00${d3}${d4}${d5}`
      : d6 === '3'
        ? `${d1}${d2}${d3}00` + `000${d4}${d5}`
        : d6 === '4'
          ? `${d1}${d2}${d3}${d4}0` + `0000${d5}`
          : `${d1}${d2}${d3}${d4}${d5}` + `0000${d6}`;
  const upcA = digits[0] + body + digits[7];
  return hasValidCheckDigit(upcA) ? upcA : null;
}

// Shops print their own codes on weighed and deli items: UPC-A starting 2, EAN-13 starting 02 or 20 to 29,
// EAN-8 starting 2.
const isInStore = (code13: string) => code13.startsWith('2') || code13.startsWith('02');

// Every reading of the code that is valid, best guess first. Only an 8-digit code can have two:
// it can be an EAN-8 and a UPC-E at once, and a product file may hold either form.
export function barcodeForms(raw: string, format?: BarcodeFormat): Barcode[] {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return [];

  if (digits.length === 8) {
    const ean8: Barcode | null =
      hasValidCheckDigit(digits) ? { kind: digits.startsWith('2') ? 'in-store' : 'product', code: digits } : null;
    const upcE = product(expandUpcE(digits));
    if (format === 'upc_e' && !upcE) return [];
    const forms =
      format === 'upc_e' ? [upcE, ean8] : format === 'ean_8' ? [ean8] : format === undefined ? [ean8, upcE] : [];
    return forms.filter((form): form is Barcode => form !== null);
  }
  if (format === 'ean_8' || format === 'upc_e') return [];

  if (digits.length === 12 && format !== 'ean_13') return list(full(digits.padStart(13, '0')));
  if (digits.length === 13 && format !== 'upc_a') return list(full(digits));
  return [];
}

export const normalizeBarcode = (raw: string, format?: BarcodeFormat): Barcode | null =>
  barcodeForms(raw, format)[0] ?? null;

const list = (barcode: Barcode | null): Barcode[] => (barcode ? [barcode] : []);

function full(code13: string): Barcode | null {
  if (!hasValidCheckDigit(code13)) return null;
  return { kind: isInStore(code13) ? 'in-store' : 'product', code: code13 };
}

function product(upcA: string | null): Barcode | null {
  return upcA === null ? null : full(upcA.padStart(13, '0'));
}

export const shardOf = (code: string): string => code.slice(-3);
