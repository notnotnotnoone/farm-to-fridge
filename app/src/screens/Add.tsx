import { lazy, Suspense, useRef, useState } from 'react';
import { basketTotal, footprint, formatKg, kmDriven } from '../../../shared/emissions.ts';
import type { BasketItem, Food } from '../../../shared/types.ts';
import { FoodRow } from '../components/FoodRow.tsx';
import { Guard } from '../components/Guard.tsx';
import { Icon } from '../components/Icon.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, FOODS } from '../data.ts';
import { DEMO_PRODUCTS, savedMatch } from '../demo.ts';
import type { Nav } from '../router.ts';
import { itemFromProduct } from '../scan.ts';
import { searchFoods } from '../search.ts';
import { addItem, removeItem, type Store } from '../store.ts';
import { useScan } from '../useScan.ts';
import { capital, plural, sizeText } from '../words.ts';

// Loaded on the first tap, so the barcode reader never delays the app.
const Scanner = lazy(() => import('../components/Scanner.tsx'));

const Corners = () => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {['M4 26V4h22', 'M74 4h22v22', 'M96 74v22H74', 'M26 96H4V74'].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}
  </svg>
);

export function Add({ store, go }: { store: Store; go: Nav['go'] }) {
  const [query, setQuery] = useState('');
  const [camera, setCamera] = useState<'off' | 'on' | 'unavailable'>('off');
  // A scanned product we couldn't match, waiting for its food.
  const [pending, setPending] = useState<{ name: string; brand: string | null } | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const { reply, saved, message, look, seen, clear } = useScan(store.demo ? savedMatch : undefined);
  const answer = useRef<HTMLDivElement>(null);
  const { basket } = store.state;
  // Decided once, so the list doesn't jump when the first food goes in.
  const [isNew] = useState(!basket.length && !store.state.shops.length);
  const total = basketTotal(basket, FOOD_BY_ID);

  const put = (item: Omit<BasketItem, 'key'>) => {
    let added = '';
    store.set((s) => {
      const next = addItem(s, item);
      added = next.basket.at(-1)!.key;
      return next;
    });
    const now = basketTotal([...basket, { ...item, key: 'new' }], FOOD_BY_ID).total;
    toast(`${capital(item.name)} added. Now ${formatKg(now)} kg`, () => store.set((s) => removeItem(s, added)));
  };
  const add = (food: Food) => {
    put({ foodId: food.id, name: pending?.name ?? food.name, brand: pending?.brand ?? null, grams: food.typicalGrams, gramsFrom: 'typical', local: false });
    setPending(null);
  };
  const addScanned = () => {
    const item = reply && itemFromProduct(reply);
    if (item) put(item);
    clear();
  };
  const scanSample = async (code: string) => {
    await look(code);
    requestAnimationFrame(() => answer.current?.scrollIntoView({ block: 'center' }));
  };
  const noCamera = () => setCamera('unavailable');

  const found = reply?.status === 'found' ? FOOD_BY_ID.get(reply.foodId) : undefined;
  const scanned = reply?.status === 'found' && found ? { ...reply, food: found, kg: footprint(found, reply.grams).total } : null;
  const digits = query.replace(/[\s-]/g, '');
  const isCode = /^\d{6,14}$/.test(digits);
  const results = isCode ? [] : searchFoods(query, FOODS);
  const aim = scanned ? 'aim got' : 'aim';
  // The button below does the same, so this one is only for people who tap the picture.
  const start = <button className={aim} tabIndex={-1} aria-hidden="true" onClick={() => setCamera('on')}><Corners /></button>;

  return (
    <>
      <section id="stage">
        <TopBar title="Add food"
          right={<button className="round" aria-label="How the numbers work" onClick={() => go('about')}><Icon name="info" /></button>} />
        {camera === 'on' ? (
          <div className="pw nt">
            <div className="cam">
              <Guard onError={noCamera}>
                <Suspense fallback={null}><Scanner onCode={seen} onUnavailable={noCamera} /></Suspense>
              </Guard>
              <span className={aim}><Corners /></span>
            </div>
          </div>
        ) : (
          <Scene spec={{ kind: 'scan', food: found ?? null }} id={found?.id ?? 'jar'} className="nt"
            label="A shelf of plain blue jars and boxes, with one product in front"
            tag={() => start} instead={<div className="pw nt"><div className="cam">{start}</div></div>} />
        )}
        <div className="hint">
          <p role="status" className={camera === 'unavailable' || scanned ? '' : 'unseen'}>{scanned ? 'Got it' : camera === 'unavailable' ? 'No camera here. Type the number under the bars instead.' : ''}</p>
          {camera === 'on' ? <button className="chip" onClick={() => setCamera('off')}>Stop the camera</button>
            : camera === 'unavailable' ? <button className="chip" onClick={() => setCamera('on')}>Try the camera again</button>
              : !scanned && (
                <div className="starts">
                  <button className="btn go" onClick={() => setCamera('on')}>Scan a barcode</button>
                  {!store.demo && <button className="btn" onClick={() => go('demo')}>Try the demo</button>}
                </div>
              )}
        </div>
      </section>
      <section id="panel" aria-label="Details">
        {isNew && !reply && (
          <section>
            <h2>See the emissions behind your food</h2>
            <p>Add a food to see the greenhouse gases it took to get to you, from the farm to your fridge.</p>
          </section>
        )}
        <div ref={answer} aria-live="polite" className={reply || message ? 'reply' : 'reply none'}>
          {message && <section><p className="notice">{message}</p></section>}
          {scanned && (
            <section>
              <div className="card">
                <Thumb food={scanned.food} />
                <div>
                  <h2>{scanned.name}, {sizeText(scanned.grams, scanned.food)}</h2>
                  <p>About {formatKg(scanned.kg)} kg CO2e</p>
                  <p className="dim">Like driving {kmDriven(scanned.kg)} km. {scanned.closest ? 'Closest match' : 'Matched'}: {scanned.food.name}.</p>
                  {saved && <p className="dim">The AI didn’t answer, so this match is a saved example.</p>}
                </div>
              </div>
              <div className="btns">
                <button className="btn" onClick={() => go('item', scanned.food.id)}>See details</button>
                <button className="btn go" onClick={addScanned}>Add to basket</button>
              </div>
            </section>
          )}
          {reply?.status === 'no-match' && (
            <section>
              <h2>{reply.name}</h2>
              <p>We couldn't match this one. Pick the food and we'll use it.</p>
              <div className="btns">
                <button className="btn" onClick={addScanned}>Add it anyway</button>
                <button className="btn go" onClick={() => {
                  // The food is usually the last word of a product's name.
                  setPending({ name: reply.name, brand: reply.brand });
                  setQuery(reply.name.split(/\s+/).at(-1) ?? '');
                  search.current?.focus();
                  clear();
                }}>Pick the food</button>
              </div>
            </section>
          )}
          {reply?.status === 'unknown-product' && <section><p className="notice">That barcode isn't in the product list. Search by name instead.</p></section>}
          {reply?.status === 'in-store' && <section><p className="notice">That code was printed by the store. Search by name instead.</p></section>}
        </div>
        {store.demo && !pending && (
          <section>
            <h2>No groceries with you?</h2>
            <p className="dim">These are real products and barcodes. Where the name isn’t enough, AI works out which food it is.</p>
            <div className="list">
              {DEMO_PRODUCTS.map((p) => (
                <FoodRow key={p.code} title={`${p.brand} ${p.name}`} picture={<Thumb food={FOOD_BY_ID.get(p.foodId)} />}
                  detail={<>{p.code}{p.ai && <> <span className="tagline">AI match</span></>}</>}
                  after={<button className="sm" aria-label={`Scan ${p.brand} ${p.name}`} onClick={() => void scanSample(p.code)}>Scan</button>} />
              ))}
            </div>
          </section>
        )}
        <section>
          <h2>{pending ? `Which food is ${pending.name}?` : 'Or search by name'}</h2>
          <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); if (isCode) void look(digits); }}>
            <Icon name="find" />
            <input ref={search} type="search" placeholder="Bananas, eggs, cheese" aria-label="Search foods, or type a barcode" autoComplete="off"
              value={query} onChange={(e) => setQuery(e.target.value)} onFocus={(e) => innerWidth < 960 && e.target.closest('section')?.scrollIntoView({ behavior: 'smooth' })} />
            {query && <button type="button" className="x" aria-label="Clear the search" onClick={() => { setQuery(''); setPending(null); search.current?.focus(); }}><Icon name="x" size={18} /></button>}
          </form>
          <div className="list">
            {isCode && (
              <FoodRow title={`Barcode ${digits}`} detail="The number under the bars"
                after={<button className="sm" onClick={() => void look(digits)}>Look up</button>} />
            )}
            {results.map((food) => (
              <FoodRow key={food.id} title={food.name} picture={<Thumb food={food} />}
                detail={`~${sizeText(food.typicalGrams, food)}, ${formatKg(footprint(food, food.typicalGrams).total)} kg CO2e`}
                onOpen={() => go('item', food.id)}
                after={<button className="sm" aria-label={`Add ${food.name}`} onClick={() => add(food)}>{basket.some((i) => i.foodId === food.id) ? 'Add another' : 'Add'}</button>} />
            ))}
            {query.trim() && !isCode && !results.length && <p className="dim">No food called “{query.trim()}”. Try a simpler word, like “bread”.</p>}
          </div>
        </section>
        <section>
          {basket.length > 0 && (
            <div className="sumline">
              <h2>{plural(basket.length, 'food')} in your basket</h2>
              <b>{formatKg(total.total)} kg CO2e</b>
            </div>
          )}
          {basket.length > 0 && (
            <div className="minis" aria-hidden="true">{basket.slice(-9).map((i) => <Thumb key={i.key} food={FOOD_BY_ID.get(i.foodId ?? '')} />)}</div>
          )}
          {basket.length ? (
            <div className="btns">
              <button className="btn" onClick={() => go('receipt')}>Add a receipt</button>
              <button className="btn" onClick={() => go('basket')}>See basket</button>
            </div>
          ) : (
            <>
              <h2>Already home?</h2>
              <p className="dim">Add everything at once from a photo of your receipt.</p>
              <div className="btns"><button className="btn full" onClick={() => go('receipt')}>Use a receipt</button></div>
            </>
          )}
        </section>
      </section>
    </>
  );
}
