import { basketTotal, footprint, formatKg } from '../../../shared/emissions.ts';
import type { Stage } from '../../../shared/types.ts';
import { BigNumber } from '../components/BigNumber.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { FoodRow } from '../components/FoodRow.tsx';
import { Icon } from '../components/Icon.tsx';
import { StageList } from '../components/StageList.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { ViewSwitch } from './Owners.tsx';
import { FOOD_BY_ID } from '../data.ts';
import type { Nav } from '../router.ts';
import { doneShopping, loadSample, localDate, removeItem, type Store } from '../store.ts';

function PastShops({ store }: { store: Store }) {
  const { shops } = store.state;
  if (!shops.length) return null;
  return (
    <section>
      <h2>Past shops</h2>
      <div className="list">
        {[...shops].reverse().map((shop, i) => (
          <FoodRow key={i} title={shop.date} detail={`${shop.items.length} ${shop.items.length === 1 ? 'food' : 'foods'}`} value={formatKg(shop.total)} />
        ))}
      </div>
    </section>
  );
}

export function Basket({ store, go }: { store: Store; go: Nav['go'] }) {
  const toast = useToast();
  const { basket } = store.state;
  const total = basketTotal(basket, FOOD_BY_ID);
  const kg = new Map(total.items.map((i) => [i.key, i.total]));
  const sorted = [...basket].sort((a, b) => (kg.get(b.key) ?? -1) - (kg.get(a.key) ?? -1));
  const plots = sorted.flatMap((i) => {
    const food = i.foodId ? FOOD_BY_ID.get(i.foodId) : undefined;
    return food && kg.has(i.key) ? [{ key: i.key, food, kg: kg.get(i.key)! }] : [];
  });
  const addFood = <button className="chip" onClick={() => go('add')}>Add food</button>;

  if (!basket.length) {
    return (
      <>
        <section id="stage">
          <TopBar title="Basket" />
          <p className="big" style={{ paddingBottom: 24 }}>Nothing in here yet</p>
        </section>
        <section id="panel" aria-label="Details">
          <h2>Start with one food</h2>
          <div className="btns">
            <button className="btn go" onClick={() => go('add')}>Add a food</button>
            <button className="btn" onClick={() => store.set(loadSample)}>Try a sample</button>
          </div>
          <div style={{ marginTop: 30 }}><PastShops store={store} /></div>
        </section>
      </>
    );
  }

  const drivers = (stage: Stage) =>
    basket
      .flatMap((i) => {
        const food = i.foodId ? FOOD_BY_ID.get(i.foodId) : undefined;
        return food && kg.has(i.key) ? [{ name: i.name, kg: footprint(food, i.grams, i.local).stages[stage] }] : [];
      })
      .filter((d) => d.kg > 0)
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 5);

  const remove = (key: string, name: string) => {
    const before = store.state.basket;
    store.set((s) => removeItem(s, key));
    toast(`${name} removed`, () => store.set((s) => ({ ...s, basket: before })));
  };

  return (
    <>
      <section id="stage">
        <TopBar title="Basket" right={addFood} />
        <ViewSwitch current="basket" go={go} />
        <BigNumber kg={total.total} notIncluded={total.notIncluded} />
        <Scene id={plots.map((p) => `${p.key}:${p.kg}`).join()} spec={{ kind: 'basket', items: plots }} onPick={(key) => go('item', key)}
          label="Each food as a piece of land, sized by its emissions" />
        <div style={{ height: 24 }} />
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <h2>{basket.length} {basket.length === 1 ? 'food' : 'foods'}, biggest first</h2>
          <div className="list">
            {sorted.map((i) => (
              <FoodRow key={i.key} title={i.name} picture={<Thumb food={i.foodId ? FOOD_BY_ID.get(i.foodId) : undefined} />}
                detail={i.foodId === null ? 'Not matched to a food' : `${i.gramsFrom === 'typical' ? '~' : ''}${i.grams} g${i.local ? ', local farm (estimate)' : ''}`}
                value={kg.has(i.key) ? formatKg(kg.get(i.key)!) : '?'}
                onOpen={() => go('item', i.key)}
                after={<button className="x" aria-label={`Remove ${i.name}`} onClick={() => remove(i.key, i.name)}><Icon name="x" size={20} /></button>} />
            ))}
          </div>
        </section>
        <section>
          <h2>From farm to fridge</h2>
          <p className="dim">Tap a stage to see which foods drive it.</p>
          <StageList stages={total.stages} drivers={drivers} />
        </section>
        <section>
          <button className="btn go full" onClick={() => { store.set((s) => doneShopping(s, localDate())); go('fridge'); }}>
            Done, put it in the fridge
          </button>
        </section>
        <PastShops store={store} />
        <section>
          <p className="dim">French averages for each kind of food, not measurements of your exact products.</p>
        </section>
      </section>
    </>
  );
}
