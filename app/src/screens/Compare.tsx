import { footprint } from '../../../shared/emissions.ts';
import { Bars } from '../components/Bars.tsx';
import { FoodRow } from '../components/FoodRow.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, FOODS } from '../data.ts';
import type { Nav } from '../router.ts';
import { capital, groupName, pickSpread } from '../words.ts';

const SHOWN = 6;
const SPOON = 20;

export function Compare({ go, back, id }: { go: Nav['go']; back: Nav['back']; id: string | null }) {
  const food = FOOD_BY_ID.get(id ?? '');
  const all = food?.swapGroup
    ? FOODS.filter((f) => f.swapGroup === food.swapGroup).map((f) => ({ food: f, kg: footprint(f, 1000).total })).sort((a, b) => b.kg - a.kg)
    : [];
  if (!food || all.length < 2) {
    return (
      <>
        <section id="stage"><TopBar title="Compare" onBack={back} /><h2 className="big low">Nothing to compare this with</h2></section>
        <section id="panel" aria-label="Details"><p className="dim">We don’t have another food people use the same way.</p></section>
      </>
    );
  }
  const group = capital(groupName(food.swapGroup!));
  const spread = pickSpread(all, SHOWN, all.findIndex((a) => a.food === food));
  const names = Object.fromEntries(all.map((a) => [a.food.id, capital(a.food.name)]));
  const peanut = FOOD_BY_ID.get('peanut-butter');
  const spoon = (f: typeof food) => Math.round((footprint(f, SPOON).total * 1000) / 10) * 10;

  return (
    <>
      <section id="stage">
        <TopBar title={group} onBack={back} />
        <h2 className="big">CO2e for one kilo of each</h2>
        <Scene id={food.id} spec={{ kind: 'compare', foods: spread.map((s) => ({ key: s.food.id, ...s })) }} names={names} onPick={(key) => go('item', key)}
          label={`${group} side by side, each piece of land sized by emissions for one kilo`} />
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <h2>Side by side</h2>
          <p className="dim">Kilograms of CO2e per kilo of food.</p>
          <Bars rows={[...spread].reverse().map((s) => ({ name: names[s.food.id]!, kg: s.kg, me: s.food === food }))} />
        </section>
        {food.swapGroup === 'spreads' && peanut && food !== peanut && (
          <section>
            <h2>For one slice of toast</h2>
            <p>A {SPOON} g spoonful of {food.name} makes about {spoon(food)} g of CO2e. The same amount of peanut butter makes about {spoon(peanut)} g.</p>
          </section>
        )}
        {all.length > spread.length && (
          <section>
            <h2>All {all.length}</h2>
            <div className="list kg">
              {all.map((a) => <FoodRow key={a.food.id} title={a.food.name} picture={<Thumb food={a.food} />} value={a.kg.toFixed(1)} onOpen={() => go('item', a.food.id)} />)}
            </div>
          </section>
        )}
      </section>
    </>
  );
}
