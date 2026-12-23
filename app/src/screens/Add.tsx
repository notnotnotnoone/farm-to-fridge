import { useState } from 'react';
import { basketTotal, footprint, formatKg } from '../../../shared/emissions.ts';
import type { Food } from '../../../shared/types.ts';
import { FoodRow } from '../components/FoodRow.tsx';
import { Icon } from '../components/Icon.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, FOODS } from '../data.ts';
import type { Nav } from '../router.ts';
import { searchFoods } from '../search.ts';
import { addItem, loadSample, removeItem, type Store } from '../store.ts';

export function Add({ store, go }: { store: Store; go: Nav['go'] }) {
  const [query, setQuery] = useState('');
  const [local, setLocal] = useState<ReadonlySet<string>>(new Set());
  const toast = useToast();
  const { basket } = store.state;
  const total = basketTotal(basket, FOOD_BY_ID);

  const add = (food: Food) => {
    let added = '';
    store.set((s) => {
      const next = addItem(s, {
        foodId: food.id, name: food.name, brand: null, grams: food.typicalGrams, gramsFrom: 'typical', local: local.has(food.id),
      });
      added = next.basket.at(-1)!.key;
      return next;
    });
    toast(`${food.name} added`, () => store.set((s) => removeItem(s, added)));
  };
  const flip = (id: string) => {
    const next = new Set(local);
    if (!next.delete(id)) next.add(id);
    setLocal(next);
  };
  const results = searchFoods(query, FOODS);

  return (
    <>
      <section id="stage">
        <TopBar title="Add your groceries" />
        <p className="big">See what your basket costs the planet</p>
        <p className="sub" style={{ paddingBottom: 20 }}>From the farm to your fridge.</p>
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <div className="sumline">
            <span>{basket.length ? `Basket so far, ${basket.length} ${basket.length === 1 ? 'food' : 'foods'}` : 'Your basket is empty'}</span>
            {basket.length > 0 && <b>about {formatKg(total.total)} kg</b>}
          </div>
          <div className="btns">
            {basket.length ? (
              <button className="btn go full" onClick={() => go('basket')}>See basket</button>
            ) : (
              <button className="btn go full" onClick={() => { store.set(loadSample); go('basket'); }}>Try a sample basket</button>
            )}
          </div>
        </section>
        <section>
          <h2>Search for a food</h2>
          <label className="find">
            <Icon name="find" />
            <input type="search" placeholder="Bananas, eggs, cheese" aria-label="Search foods" autoComplete="off"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="list">
            {results.map((food) => {
              const kg = footprint(food, food.typicalGrams, local.has(food.id)).total;
              return (
                <div key={food.id} className="result">
                  <FoodRow title={food.name} detail={`${food.typicalGrams} g, about ${formatKg(kg)} kg CO2e${local.has(food.id) ? ' (estimate)' : ''}`}
                    onOpen={() => go('item', food.id)}
                    after={<button className="sm" aria-label={`Add ${food.name}`} onClick={() => add(food)}>Add</button>} />
                  <label className="farm">
                    <input type="checkbox" checked={local.has(food.id)} onChange={() => flip(food.id)} /> From a local farm
                  </label>
                </div>
              );
            })}
            {query.trim() && !results.length && <p className="dim">No food by that name. Try a simpler word.</p>}
          </div>
        </section>
      </section>
    </>
  );
}
