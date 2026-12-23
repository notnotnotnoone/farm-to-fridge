export const STAGES = ['farm', 'factory', 'packaging', 'transport', 'store', 'home'] as const;
export type Stage = (typeof STAGES)[number];
export type PerStage = Record<Stage, number>;

export interface Food {
  id: string;
  name: string;
  agb: string;
  agbName: string;
  perKg: PerStage;
  typicalGrams: number;
  swapGroup: string | null;
  storage: string;
  look: { model: string; colors: Record<string, string> };
}

export interface BasketItem {
  key: string;
  foodId: string | null;
  name: string;
  brand: string | null;
  grams: number;
  gramsFrom: 'receipt' | 'listing' | 'typical' | 'user';
  local: boolean;
  nutriScore?: 'a' | 'b' | 'c' | 'd' | 'e' | null;
  price?: number | null;
}

export interface Footprint {
  total: number;
  stages: PerStage;
  estimate: boolean;
}

export type StorageFile = Record<
  string,
  {
    place: 'fridge' | 'freezer' | 'counter' | 'cupboard';
    days: number | null;
    text: string;
    sourceUrl: string;
  }
>;
