export type BarcodeFormat = 'ean_13' | 'ean_8' | 'upc_a' | 'upc_e';
export type ProductRow = [
  name: string,
  brand: string | null,
  grams: number | null,
  nutriScore: 'a' | 'b' | 'c' | 'd' | 'e' | null,
  category: string | null,
];

type Barcode = { kind: 'product'; code: string } | { kind: 'in-store'; code: string };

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

// Shops print their own codes on weighed and deli items: UPC-A starting 2, EAN-13 starting 02 or 20 to 29.
const isInStore = (code13: string) => code13.startsWith('2') || code13.startsWith('02');

export function normalizeBarcode(raw: string, format?: BarcodeFormat): Barcode | null {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return null;

  if (digits.length === 8) {
    if (format === 'upc_e') return product(expandUpcE(digits));
    if (format !== undefined && format !== 'ean_8') return null;
    if (hasValidCheckDigit(digits)) return { kind: 'product', code: digits };
    return format === undefined ? product(expandUpcE(digits)) : null;
  }
  if (format === 'ean_8' || format === 'upc_e') return null;

  if (digits.length === 12 && format !== 'ean_13') return full(digits.padStart(13, '0'));
  if (digits.length === 13 && format !== 'upc_a') return full(digits);
  return null;
}

function full(code13: string): Barcode | null {
  if (!hasValidCheckDigit(code13)) return null;
  return { kind: isInStore(code13) ? 'in-store' : 'product', code: code13 };
}

function product(upcA: string | null): Barcode | null {
  return upcA === null ? null : full(upcA.padStart(13, '0'));
}

export const shardOf = (code: string): string => code.slice(-3);
