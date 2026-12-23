import { useState } from 'react';
import { FOODS } from '../data.ts';
import { searchFoods } from '../search.ts';
import type { Food } from '../../../shared/types.ts';

export function FoodPicker({ label, start = '', onPick }: { label: string; start?: string; onPick: (food: Food) => void }) {
  const [query, setQuery] = useState(start);
  return (
    <>
      <label className="find">
        <input type="search" aria-label={label} placeholder={label} autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="choices">
        {searchFoods(query, FOODS, 6).map((food) => (
          <button key={food.id} className="sm" onClick={() => onPick(food)}>{food.name}</button>
        ))}
      </div>
    </>
  );
}
