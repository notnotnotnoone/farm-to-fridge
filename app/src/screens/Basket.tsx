import { useState } from 'react';
import { basketTotal, footprint, formatKg } from '../../../shared/emissions.ts';
import type { Stage } from '../../../shared/types.ts';
import { BigNumber } from '../components/BigNumber.tsx';
import { FoodRow } from '../components/FoodRow.tsx';
import { Icon } from '../components/Icon.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { StageList } from '../components/StageList.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import type { Nav } from '../router.ts';
import { doneShopping, loadSample, localDate, removeItem, type Store } from '../store.ts';
import { capital, plural, sizeText } from '../words.ts';
import { ViewSwitch } from './Owners.tsx';

const day = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('en-CA', { month: 'long', day: 'numeric' });

function PastShops({ store }: { store: Store }) {
  const { shops } = store.state;
  if (!shops.length) return null;
  return (
    <section>
      <h2>Past shops</h2>
      <div className="list kg">
        {[...shops].reverse().map((shop, i) => (
          <FoodRow key={i} title={day(shop.date)} detail={plural(shop.items.length, 'food')} value={formatKg(shop.total)} />
        ))}
      </div>
    </section>
  );
}

export function Basket({ store, go }: { store: Store; go: Nav['go'] }) {
  const toast = useToast();
  const [row, setRow] = useState<string | null>(null);
  const [plot, setPlot] = useState<string | null>(null);
  const { basket } = store.state;
  const total = basketTotal(basket, FOOD_BY_ID);
  const kg = new Map(total.items.map((i) => [i.key, i.total]));
  const sorted = [...basket].sort((a, b) => (kg.get(b.key) ?? -1) - (kg.get(a.key) ?? -1));
  const plots = sorted.flatMap((i) => {
    const food = i.foodId ? FOOD_BY_ID.get(i.foodId) : undefined;
    return food && kg.has(i.key) ? [{ key: i.key, food, kg: kg.get(i.key)! }] : [];
  });
  const scene = (
    <Scene id={plots.map((p) => `${p.key}:${p.kg}`).join()} spec={{ kind: 'basket', items: plots }} onPick={(key) => go('item', key)} className={plots.length > 4 ? 'nt some' : 'nt'}
      lift={row ?? plot} onHover={setPlot} foods={Object.fromEntries(plots.map((p) => [p.key, p.food]))}
      names={Object.fromEntries(basket.map((i) => [i.key, capital(i.name)]))}
      label={plots.length ? 'Each food as a piece of land, sized by its emissions' : 'An empty tray'} />
  );

  if (!basket.length) {
    return (
      <>
        <section id="stage">
          <TopBar title="Basket" />
          <h2 className="big">{store.state.shops.length ? 'Ready for your next shop' : 'Nothing in here yet'}</h2>
          {scene}
        </section>
        <section id="panel" aria-label="Details">
          <section>
            <h2>{store.state.shops.length ? 'Your last shop is in the fridge' : 'Add your first food'}</h2>
            <p className="dim">Each food becomes a piece of land. The bigger the land, the more emissions it took to make.</p>
            <div className="btns">
              {store.state.shops.length ? <button className="btn" onClick={() => go('fridge')}>See your fridge</button>
                : <button className="btn" onClick={() => store.set(loadSample)}>Try a sample</button>}
              <button className="btn go" onClick={() => go('add')}>Add a food</button>
            </div>
          </section>
          <PastShops store={store} />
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
    setRow(null);
    store.set((s) => removeItem(s, key));
    toast(`${capital(name)} removed`, () => store.set((s) => ({ ...s, basket: before })));
  };

  const empty = () => {
    const before = store.state.basket;
    store.set((s) => ({ ...s, basket: [] }));
    toast('Basket emptied', () => store.set((s) => ({ ...s, basket: before })));
  };
  const finish = () => {
    const before = store.state;
    store.set((s) => doneShopping(s, localDate()));
    toast(`${plural(basket.length, 'food')} moved to your fridge`, () => { store.set(() => before); go('basket'); });
    go('fridge');
  };

  return (
    <>
      <section id="stage">
        <TopBar title="Basket" right={<button className="chip" onClick={() => go('add')}>Add food</button>} />
        <BigNumber kg={total.total} notIncluded={total.notIncluded} onExplain={() => go('about')} />
        <ViewSwitch current="basket" go={go} />
        <p className="legend">Each patch is one food. A bigger patch means more emissions.</p>
        {scene}
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <h2>{plural(basket.length, 'food')}, biggest first</h2>
          <p className="dim">Tap a food to see where its emissions come from.</p>
          <div className="list kg">
            {sorted.map((i) => {
              const food = i.foodId ? FOOD_BY_ID.get(i.foodId) : undefined;
              return (
                <FoodRow key={i.key} title={i.name} picture={<Thumb food={food} />} hot={plot === i.key} onHover={(over) => setRow(over ? i.key : null)}
                  detail={!food ? 'Not matched to a food' : `${i.gramsFrom === 'typical' ? '~' : ''}${sizeText(i.grams, food)}${i.local ? ', local farm (estimate)' : ''}`}
                  value={kg.has(i.key) ? formatKg(kg.get(i.key)!) : '?'}
                  onOpen={() => go('item', i.key)}
                  after={<button className="x" aria-label={`Remove ${i.name}`} onClick={() => remove(i.key, i.name)}><Icon name="x" size={20} /></button>} />
              );
            })}
          </div>
          <button className="link" onClick={empty}>Empty the basket</button>
        </section>
        <section>
          <h2>Finished shopping?</h2>
          <p className="dim">Move these to your fridge. It shows what to eat first, and the basket is cleared for next time.</p>
          <div className="btns"><button className="btn go full" onClick={finish}>Move to fridge</button></div>
        </section>
        <section>
          <h2>Where it adds up</h2>
          <p>{formatKg(total.stages.farm)} of the {formatKg(total.total)} kg happened on farms. Moving everything around was {formatKg(total.stages.transport)} kg.</p>
          <StageList stages={total.stages} drivers={drivers} />
        </section>
        <PastShops store={store} />
        <section>
          <p className="dim">French averages for each kind of food, not measurements of your exact products.</p>
          <button className="link" onClick={() => go('about')}>How the numbers work</button>
        </section>
      </section>
    </>
  );
}
