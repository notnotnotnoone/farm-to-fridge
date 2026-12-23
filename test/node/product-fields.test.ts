import { describe, expect, test } from 'vitest';
import { listedGrams } from '../../shared/product-fields.ts';

const ICE = ['en:desserts', 'en:frozen-desserts', 'en:ice-creams'];

describe('listedGrams', () => {
  test('a plain weight stays as it is', () => {
    expect(listedGrams(400, '400 g', ['en:breads'])).toBe(400);
    expect(listedGrams('500', null, [])).toBe(500);
  });
  test('out of range or missing stays null', () => {
    expect(listedGrams(0.5, '', [])).toBeNull();
    expect(listedGrams(60000, '', [])).toBeNull();
    expect(listedGrams(undefined, '1 L', ICE)).toBeNull();
  });
  test('a frozen dessert sold by volume is 0.54 kg per litre, rounded', () => {
    for (const quantity of ['1.75 L', '1.75L', '1750 ml', '175 cl', '1.75 litres', '59 fl oz']) {
      expect(listedGrams(1750, quantity, ICE), quantity).toBe(945);
    }
    expect(listedGrams(473, '473 ml', ['en:sorbets'])).toBe(255);
    expect(listedGrams(500, '500 ml', ['en:gelato'])).toBe(270);
    expect(listedGrams(500, '500 ml', ['en:frozen-yogurts'])).toBe(270);
    expect(listedGrams(500, '500 ml', ['en:frozen-desserts'])).toBe(270);
  });
  test('a frozen dessert sold by weight stays as it is', () => {
    expect(listedGrams(500, '500 g', ICE)).toBe(500);
    expect(listedGrams(1000, '1 kg', ICE)).toBe(1000);
  });
  test('a drink or sauce sold by volume stays as it is', () => {
    expect(listedGrams(1000, '1 L', ['en:milks'])).toBe(1000);
    expect(listedGrams(750, '750 ml', ['en:sauces'])).toBe(750);
  });
});
