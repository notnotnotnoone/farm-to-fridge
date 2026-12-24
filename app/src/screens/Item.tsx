import { useRef, useState } from 'react';
import { footprint, formatKg } from '../../../shared/emissions.ts';
import { swapsFor } from '../../../shared/swaps.ts';
import { STAGES, type Food, type Stage } from '../../../shared/types.ts';
import { Bars } from '../components/Bars.tsx';
import { BigNumber } from '../components/BigNumber.tsx';
import { FoodRow } from '../components/FoodRow.tsx';
import { Icon } from '../components/Icon.tsx';
import { BrandChain, useBrandReplies } from '../components/Ownership.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { StageList } from '../components/StageList.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, FOODS } from '../data.ts';
import { groupByOwner } from '../owners.ts';
import type { Nav } from '../router.ts';
import { farmSays } from '../scene/lands.ts';
import { addItem, removeItem, updateItem, type Store } from '../store.ts';
import { capital, groupName, sizeText } from '../words.ts';
import { splitOf } from './Farm.tsx';

const perKilo = (food: Food, local = false) => footprint(food, 1000, local).total;

// Everyday foods from low to high, to show where this one sits.
const LADDER = [
  ['apples', 'Apples'], ['baguette', 'Baguette'], ['bananas', 'Bananas'], ['2-milk', 'Milk'], ['eggs', 'Eggs'], ['frozen-waffles', 'Waffles'],
  ['peanut-butter', 'Peanut butter'], ['chicken-breast', 'Chicken'], ['cheddar', 'Cheddar'], ['butter', 'Butter'], ['dark-chocolate', 'Dark chocolate'], ['beef-steak', 'Beef'],
].flatMap(([id, name]) => {
  const food = FOOD_BY_ID.get(id!);
  return food ? [{ id: id!, name: name!, kg: perKilo(food) }] : [];
}).sort((a, b) => a.kg - b.kg);

function nextTo(food: Food, name: string, kg: number) {
  const others = LADDER.filter((l) => l.id !== food.id && l.name.toLowerCase() !== name.toLowerCase());
  const picked = [others[0], others.filter((l) => l.kg < kg).at(-1), others.find((l) => l.kg > kg), others.at(-1)];
  return [...new Set(picked.filter((l) => l !== undefined)), { name, kg, me: true }].sort((a, b) => a.kg - b.kg);
}

function Owner({ brand, go }: { brand: string; go: Nav['go'] }) {
  const { replies, waiting, failed } = useBrandReplies([brand]);
  const reply = replies.get(brand);
  const group = reply ? groupByOwner([{ brand, kg: 0, reply }])[0]! : null;
  return (
    <section>
      <h2>Who owns it</h2>
      {waiting && <p className="dim">Looking it up…</p>}
      {failed && <p className="dim">{failed}</p>}
      {group && <BrandChain {...group.brands[0]!} />}
      {group && group.owner !== 'Unknown' && (
        <div className="btns"><button className="btn full" onClick={() => go('company', group.owner)}>More about {group.owner}</button></div>
      )}
    </section>
  );
}

// `id` is a basket item's key, or a food id for a food that is not in the basket.
export function Item({ store, go, back, id }: { store: Store; go: Nav['go']; back: Nav['back']; id: string | null }) {
  const toast = useToast();
  const [hot, setHot] = useState<string | null>(null);
  const cooling = useRef(0);
  const item = store.state.basket.find((i) => i.key === id);
  const food = FOOD_BY_ID.get(item ? (item.foodId ?? '') : (id ?? ''));

  if (!food) {
    return (
      <>
        <section id="stage">
          <TopBar title={item?.name ?? 'Not found'} onBack={back} />
          <h2 className="big low">No emissions figure for this one</h2>
        </section>
        <section id="panel" aria-label="Details">
          <section>
            <p>{item ? 'It is left out of your total. Search for the closest food to count it.' : 'It may have been removed from your basket.'}</p>
            <div className="btns">
              {item && <button className="btn" onClick={() => { store.set((s) => removeItem(s, item.key)); back(); }}>Remove</button>}
              <button className="btn go" onClick={() => go('add')}>Search for a food</button>
            </div>
          </section>
        </section>
      </>
    );
  }

  const grams = item?.grams && item.grams > 0 ? item.grams : food.typicalGrams;
  const own = footprint(food, grams, item?.local);
  const name = item?.name ?? food.name;
  const each = perKilo(food, item?.local);
  // A local item counts transport only, so it can't be compared with shop foods.
  const swaps = item?.local ? [] : swapsFor(food, grams, FOODS);
  const alike = food.swapGroup ? FOODS.filter((f) => f.swapGroup === food.swapGroup).length : 0;
  const score = item?.nutriScore && /^[a-e]$/.test(item.nutriScore) ? item.nutriScore.toUpperCase() : null;
  const biggest = STAGES.reduce((a, s) => (own.stages[s] > own.stages[a] ? s : a));
  const farm = farmSays(food);
  const says: Partial<Record<Stage, string>> = {
    ...(farm && { farm }),
    ...(biggest === 'transport' && { transport: 'Bringing it to the store. For this food, it’s the biggest part.' }),
  };
  const times = Math.round(each);

  const pick = (stage: string) => {
    if (stage === 'farm' && splitOf(food)) return go('farm', food.id);
    document.getElementById(`stage-${stage}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setHot(stage);
    clearTimeout(cooling.current);
    cooling.current = window.setTimeout(() => setHot(null), 1800);
  };

  return (
    <>
      <section id="stage">
        <TopBar title={`${capital(name)}, ${item?.gramsFrom === 'typical' ? '~' : ''}${sizeText(grams, food)}`} onBack={back}
          right={<button className="round" aria-label="How the numbers work" onClick={() => go('about')}><Icon name="info" /></button>} />
        <BigNumber kg={own.total} onExplain={() => go('about')} />
        <Scene id={`${food.id}:${item?.local ?? false}`} spec={{ kind: 'trail', key: item?.key ?? food.id, food, stages: own.stages }} onPick={pick}
          label={`The path of ${food.name} from farm to fridge, each stage sized by its emissions`} />
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <h2>From farm to fridge</h2>
          <p className="dim">Bigger land means more emissions.</p>
          <StageList stages={own.stages} says={says} hot={hot} />
          {splitOf(food) && <div className="btns"><button className="btn full" onClick={() => go('farm', food.id)}>See what’s grown there</button></div>}
        </section>
        {item && (
          <section>
            <label className="grams">
              <span>Weight in grams{item.gramsFrom === 'typical' && <small>This is a typical size</small>}</span>
              <input type="number" inputMode="numeric" min={1} max={50000} defaultValue={item.grams || ''} key={item.key}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  if (value >= 1 && value <= 50_000) store.set((s) => updateItem(s, item.key, { grams: value, gramsFrom: 'user' }));
                }} />
            </label>
            {name.toLowerCase() !== food.name.toLowerCase() && <p className="dim">These are the numbers for {food.name}, the closest food we have.</p>}
            {!item.brand && (
              <label className="switch">
                <span>From a local farm<small>Only changes transport, and it’s an estimate</small></span>
                <input type="checkbox" role="switch" checked={item.local} onChange={(e) => store.set((s) => updateItem(s, item.key, { local: e.target.checked }))} />
              </label>
            )}
          </section>
        )}
        <section>
          <h2>Next to other foods</h2>
          <p className="dim">Kilograms of CO2e to make one kilo. This one makes about {times > 1 ? `${times} times its own weight` : each < 0.7 ? `${formatKg(each)} kg` : 'its own weight'}.</p>
          <Bars rows={nextTo(food, capital(name), each)} />
          {alike > 1 && <div className="btns"><button className="btn full" onClick={() => go('compare', food.id)}>Compare {groupName(food.swapGroup!)}</button></div>}
        </section>
        {swaps.length > 0 && (
          <section>
            <h2>Lower CO2e options</h2>
            <div className="list kg">
              {swaps.map((s) => {
                const other = FOOD_BY_ID.get(s.foodId)!;
                return (
                  <FoodRow key={s.foodId} title={other.name} detail={`${s.percentLess}% less`} picture={<Thumb food={other} />}
                    value={formatKg(s.total)} onOpen={() => go('item', s.foodId)} />
                );
              })}
            </div>
          </section>
        )}
        {score && (
          <section>
            <h2>Nutri-Score {score}</h2>
            <p className="dim">A is the healthiest score and E is the lowest. From <a className="link" href="https://world.openfoodfacts.org/nutriscore" target="_blank" rel="noopener noreferrer">Open Food Facts</a>.</p>
            <div className="ns" aria-hidden="true">{[...'ABCDE'].map((l) => <span key={l} className={l === score ? 'on' : ''}>{l}</span>)}</div>
          </section>
        )}
        {item?.brand?.trim() && <Owner brand={item.brand.trim()} go={go} />}
        <section>
          <p className="dim">This is an average for this kind of food, not a measurement of this exact product.</p>
          <button className="link" onClick={() => go('about')}>How the numbers work</button>
        </section>
      </section>
      <section id="act" aria-label="Basket">
        {item ? (
          <button className="btn full" onClick={() => {
            const before = store.state.basket;
            store.set((s) => removeItem(s, item.key));
            toast(`${capital(name)} removed`, () => store.set((s) => ({ ...s, basket: before })));
            back();
          }}>Remove from basket</button>
        ) : (
          <button className="btn go full" onClick={() => {
            store.set((s) => addItem(s, { foodId: food.id, name: food.name, brand: null, grams, gramsFrom: 'typical', local: false }));
            toast(`${capital(food.name)} added`);
            go('basket');
          }}>Add to basket</button>
        )}
      </section>
    </>
  );
}
