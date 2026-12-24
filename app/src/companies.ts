import { ownerKey } from './owners.ts';

type Source = { name: string; url: string };
export type CompanyFacts = {
  colour: string;
  office: string;
  facts: string[];
  // Each brand is a generic shape in the scene, or one of our own food models.
  brands: { name: string; shape?: string; foodId?: string }[];
  sources: Source[];
};

const FACTS: Record<string, CompanyFacts> = {
  nestle: {
    colour: '#111a72', office: 'Vevey, Switzerland',
    facts: ['Its Toronto factory makes chocolate, including Smarties and Coffee Crisp.', 'In the US, Hershey’s makes Kit Kat under licence.'],
    brands: [{ name: 'Kit Kat', foodId: 'chocolate-wafer-bar' }, { name: 'Nescafé', shape: 'cup' }, { name: 'Smarties', shape: 'candy' }, { name: 'Purina', shape: 'pet-orange' }, { name: 'Coffee-mate', shape: 'creamer' }],
    sources: [{ name: 'Nestlé Canada', url: 'https://www.corporate.nestle.ca/en/aboutus/history' }, { name: 'Nestlé Canada jobs', url: 'https://www.corporate.nestle.ca/jobs/working-nestle-canada' }, { name: 'Food Business News', url: 'https://www.foodbusinessnews.net/articles/31029-nestle-canada-expands-toronto-confectionery-facility' }],
  },
  ferrero: {
    colour: '#4a1d05', office: 'Luxembourg',
    facts: ['It started in Alba, Italy, in 1946.', 'It has run a factory in Brantford, Ontario, since 2006.'],
    brands: [{ name: 'Nutella', foodId: 'chocolate-hazelnut-spread' }, { name: 'Kinder', shape: 'egg' }, { name: 'Tic Tac', shape: 'mints' }, { name: 'Ferrero Rocher', shape: 'chocolates' }],
    sources: [{ name: 'Ferrero', url: 'https://www.ferrero.com/int/en/our-brands/all-brands' }, { name: 'Food Business News', url: 'https://www.foodbusinessnews.net/articles/28103-ferrero-invests-c445-million-to-expand-ontario-plant' }],
  },
  'kraft-heinz': {
    colour: '#2433c9', office: 'Chicago and Pittsburgh, US',
    facts: ['Its Montreal factory makes Kraft Dinner and peanut butter.'],
    brands: [{ name: 'Kraft Peanut Butter', foodId: 'peanut-butter' }, { name: 'Heinz', shape: 'ketchup' }, { name: 'Kraft Dinner', shape: 'dinner' }, { name: 'Philadelphia', shape: 'cream' }],
    sources: [{ name: 'Retail Insider', url: 'https://retail-insider.com/?p=209711' }, { name: 'CTV News', url: 'https://www.ctvnews.ca/business/article/ramen-flavoured-kraft-dinner-kd-cream-soda-kraft-heinz-canada-bets-on-new-flavours-to-win-back-shoppers/' }],
  },
  mars: {
    colour: '#4656ea', office: 'McLean, Virginia, US',
    facts: ['It bought Kellanova, the maker of Eggo and Pringles, in December 2025.'],
    brands: [{ name: 'Eggo', foodId: 'frozen-waffles' }, { name: 'M&M’s', shape: 'candy' }, { name: 'Snickers', shape: 'bar' }, { name: 'Pedigree', shape: 'pet-yellow' }, { name: 'Pringles', shape: 'tube' }],
    sources: [{ name: 'Mars', url: 'https://www.businesswire.com/news/home/20251210437167/en' }],
  },
};

export const factsFor = (owner: string): CompanyFacts | null => FACTS[ownerKey(owner)] ?? null;
