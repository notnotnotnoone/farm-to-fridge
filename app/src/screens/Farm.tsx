import { footprint, formatKg } from '../../../shared/emissions.ts';
import type { Food } from '../../../shared/types.ts';
import { BigNumber } from '../components/BigNumber.tsx';
import { Scene } from '../components/Scene.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import type { Nav } from '../router.ts';
import { landFor } from '../scene/lands.ts';
import type { Store } from '../store.ts';
import { capital } from '../words.ts';

// Only foods whose split between crops comes from a published typical recipe can be opened up.
const CROPS: Record<string, { name: string; says: string }[]> = {
  'chocolate-hazelnut-spread': [
    { name: 'Cocoa', says: 'Forest is often cleared to grow it, which releases a lot of carbon.' },
    { name: 'Butter and milk', says: 'Cows burp methane, a strong greenhouse gas.' },
    { name: 'Hazelnuts', says: 'They grow on trees and need less than the rest.' },
  ],
};
export const splitOf = (food: Food) => CROPS[food.id] ?? null;

export function Farm({ store, go, back, id }: { store: Store; go: Nav['go']; back: Nav['back']; id: string | null }) {
  const food = FOOD_BY_ID.get(id ?? '');
  const crops = food && splitOf(food);
  if (!food || !crops) {
    return (
      <>
        <section id="stage"><TopBar title="Farm" onBack={back} /><h2 className="big low">Nothing to look inside here</h2></section>
        <section id="panel" aria-label="Details"><p className="dim">We only have the split between crops for a few foods.</p></section>
      </>
    );
  }
  const item = store.state.basket.find((i) => i.foodId === food.id);
  const kg = footprint(food, item && item.grams > 0 ? item.grams : food.typicalGrams).stages.farm;
  const parts = landFor(food).map((l, i) => ({ key: crops[i]!.name, model: l.model, kg: kg * l.share }));
  return (
    <>
      <section id="stage">
        <TopBar title={`${capital(item?.name ?? food.name)}’s farm`} onBack={back} />
        <BigNumber kg={kg} driving={false} onExplain={() => go('about')} />
        <Scene id={food.id} spec={{ kind: 'farm', food, parts }} label="Each crop as its own field, sized by its emissions" />
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <h2>Three crops, one jar</h2>
          <p className="dim">Each field is sized by its emissions.</p>
          <div className="list kg">
            {parts.map((p, i) => (
              <div className="row says" key={p.key}><span><strong>{p.key}</strong><small>{crops[i]!.says}</small></span><b>{formatKg(p.kg)}</b></div>
            ))}
          </div>
        </section>
        <section><p className="dim">The split comes from a typical recipe for chocolate hazelnut spread. No maker’s exact recipe is public.</p></section>
      </section>
    </>
  );
}
