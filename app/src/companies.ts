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
    facts: ['Its Toronto factory makes chocolate, including Smarties and Coffee Crisp.', 'In the US, Hershey’s makes Kit Kat under licence.', 'It bought Gerber baby food in 2007 from Novartis, a drug company.', 'It sells Starbucks coffee in grocery stores, but it doesn’t own Starbucks.'],
    brands: [{ name: 'Kit Kat', foodId: 'chocolate-wafer-bar' }, { name: 'Gerber', foodId: 'baby-food' }, { name: 'Nescafé', shape: 'cup' }, { name: 'Purina', shape: 'pet-orange' }, { name: 'Coffee-mate', shape: 'creamer' }],
    sources: [{ name: 'Nestlé Canada', url: 'https://www.corporate.nestle.ca/en/aboutus/history' }, { name: 'Wikipedia on Gerber', url: 'https://en.wikipedia.org/wiki/Gerber_Products_Company' }, { name: 'Independent Grocers on Starbucks', url: 'https://cfig.ca/blog/2018/08/28/official-launch-of-nestle-starbucks-coffee-lancement-officiel-de-nestle-starbucks-coffee/' }, { name: 'Nestlé Canada jobs', url: 'https://www.corporate.nestle.ca/jobs/working-nestle-canada' }, { name: 'Food Business News', url: 'https://www.foodbusinessnews.net/articles/31029-nestle-canada-expands-toronto-confectionery-facility' }],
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
  'milton-hershey-school-trust': {
    colour: '#4a1d05', office: 'Hershey, Pennsylvania, US',
    facts: ['It pays for a school in Hershey where students live with all costs covered.', 'Milton Hershey gave it all his chocolate company stock in 1918, then worth $60 million.'],
    brands: [{ name: 'SkinnyPop', foodId: 'popcorn' }, { name: 'Hershey’s', shape: 'bar' }, { name: 'Reese’s', foodId: 'chocolates-box' }, { name: 'Pirate’s Booty', foodId: 'cheese-puffs' }],
    sources: [{ name: 'Hershey Trust', url: 'https://www.hersheytrust.com/history' }, { name: 'Milton Hershey School', url: 'https://www.mhskids.org/' }, { name: 'Hershey', url: 'https://www.thehersheycompany.com/en_us/home/about-us/the-company.html' }],
  },
  fcf: {
    colour: '#2433c9', office: 'Kaohsiung, Taiwan',
    facts: ['It bought Bumble Bee, with Clover Leaf, for US$928 million in January 2020, after Bumble Bee filed for bankruptcy.'],
    brands: [{ name: 'Clover Leaf', foodId: 'canned-tuna' }, { name: 'Bumble Bee', foodId: 'canned-salmon' }, { name: 'Brunswick', foodId: 'sardines' }],
    sources: [{ name: 'SeafoodSource', url: 'https://www.seafoodsource.com/news/business-finance/bumble-bee-closes-sale-to-fcf-ceo-jan-tharp-calls-it-an-exciting-new-chapter' }],
  },
  'chearavanont-family': {
    colour: '#d8141c', office: 'Bangkok, Thailand',
    facts: ['Its company, Charoen Pokphand Group, also runs over 15,000 7-Eleven stores.', 'Michelina’s started in Minnesota. The group’s food company bought its maker in 2016.'],
    brands: [{ name: 'Michelina’s', foodId: 'frozen-lasagna' }, { name: 'Budget Gourmet', shape: 'dinner' }, { name: '7-Eleven in Thailand', shape: 'cup' }],
    sources: [{ name: 'Charoen Pokphand on Wikipedia', url: 'https://en.wikipedia.org/wiki/Charoen_Pokphand' }, { name: 'Bellisio Foods on Wikipedia', url: 'https://en.wikipedia.org/wiki/Bellisio_Foods' }],
  },
  'weston-family': {
    colour: '#d8141c', office: 'Toronto, Canada',
    facts: ['It controls two companies called Wittington Investments. The one in Toronto leads to Loblaw. The one in London leads to Associated British Foods, which makes Twinings tea.'],
    brands: [{ name: 'President’s Choice', foodId: 'maple-syrup' }, { name: 'No Name', shape: 'dinner' }, { name: 'T&T', foodId: 'dumplings' }, { name: 'Twinings', shape: 'cup' }],
    sources: [{ name: 'Wittington Investments on Wikipedia', url: 'https://en.wikipedia.org/wiki/Wittington_Investments' }, { name: 'Loblaw on Wikipedia', url: 'https://en.wikipedia.org/wiki/Loblaw_Companies' }],
  },
};

export const factsFor = (owner: string): CompanyFacts | null => FACTS[ownerKey(owner)] ?? null;
