import { footprint, formatKg } from '../../../shared/emissions.ts';
import { BigNumber } from '../components/BigNumber.tsx';
import { BrandChain, useBrandReplies } from '../components/Ownership.tsx';
import { Scene } from '../components/Scene.tsx';
import { StageList } from '../components/StageList.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import { groupByOwner } from '../owners.ts';
import type { Nav } from '../router.ts';
import { addItem, removeItem, updateItem, type Store } from '../store.ts';

function Owner({ brand }: { brand: string }) {
  const { replies, waiting, failed } = useBrandReplies([brand]);
  const reply = replies.get(brand);
  const owned = reply ? groupByOwner([{ brand, kg: 0, reply }])[0]!.brands[0]! : null;
  return (
    <section>
      <h2>Who owns it</h2>
      {waiting && <p className="dim">Looking up</p>}
      {failed && <p className="dim">{failed}</p>}
      {owned && <BrandChain {...owned} />}
    </section>
  );
}

// `id` is a basket item's key, or a food id for a food that is not in the basket.
export function Item({ store, go, back, id }: { store: Store; go: Nav['go']; back: Nav['back']; id: string | null }) {
  const toast = useToast();
  const item = store.state.basket.find((i) => i.key === id);
  const food = FOOD_BY_ID.get(item ? (item.foodId ?? '') : (id ?? ''));

  if (!food) {
    return (
      <>
        <section id="stage">
          <TopBar title={item?.name ?? 'Not found'} onBack={back} />
          <p className="big" style={{ paddingBottom: 24 }}>No emissions figure for this one</p>
        </section>
        <section id="panel" aria-label="Details">
          <p>It is left out of your total.</p>
          <div className="btns">
            {item && <button className="btn" onClick={() => { store.set((s) => removeItem(s, item.key)); back(); }}>Remove</button>}
            <button className="btn go" onClick={() => go('add')}>Search for a food</button>
          </div>
        </section>
      </>
    );
  }

  const grams = item?.grams && item.grams > 0 ? item.grams : food.typicalGrams;
  const own = footprint(food, grams, item?.local);
  const name = item?.name ?? food.name;

  return (
    <>
      <section id="stage">
        <TopBar title={name} onBack={back} />
        <BigNumber kg={own.total} />
        <Scene id={`${food.id}:${own.total}`} spec={{ kind: 'trail', food, stages: own.stages }}
          onPick={(stage) => document.getElementById(`stage-${stage}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
          label={`The path of ${food.name} from farm to fridge, each stage sized by its emissions`} />
        <div style={{ height: 24 }} />
      </section>
      <section id="panel" aria-label="Details">
        {item && (
          <section>
            <label className="grams">
              <span>Weight in grams{item.gramsFrom === 'typical' ? ' (~typical size)' : ''}</span>
              <input type="number" inputMode="numeric" min={1} max={50000} defaultValue={item.grams || ''} key={item.key}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  if (value >= 1 && value <= 50_000) store.set((s) => updateItem(s, item.key, { grams: value, gramsFrom: 'user' }));
                }} />
            </label>
            <p className="dim">Matched to {food.name}{item.local ? '. Local farm: transport only, estimate.' : ''}</p>
          </section>
        )}
        <section>
          <h2>From farm to fridge</h2>
          <StageList stages={own.stages} />
          <p className="dim">{formatKg(footprint(food, 1000, item?.local).total)} kg CO2e for one kilo. This is an average for this kind of food, not a measurement of this exact product.</p>
        </section>
        {item?.brand?.trim() && <Owner brand={item.brand.trim()} />}
        <div className="btns">
          {item ? (
            <button className="btn full" onClick={() => { store.set((s) => removeItem(s, item.key)); back(); }}>Remove from basket</button>
          ) : (
            <button className="btn go full" onClick={() => {
              store.set((s) => addItem(s, { foodId: food.id, name: food.name, brand: null, grams, gramsFrom: 'typical', local: false }));
              toast(`${food.name} added`);
              go('basket');
            }}>Add to basket</button>
          )}
        </div>
      </section>
    </>
  );
}
