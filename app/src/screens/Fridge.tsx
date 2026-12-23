import { useState } from 'react';
import type { Meal } from '../../../server/meals.ts';
import { formatKg } from '../../../shared/emissions.ts';
import { eatFirst, wastedKg } from '../../../shared/fridge.ts';
import { ApiFailure, getMeal } from '../api.ts';
import { Scene, Thumb } from '../components/Scene.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, STORAGE } from '../data.ts';
import type { Nav } from '../router.ts';
import { localDate, markItem, wastedDollars, type Store } from '../store.ts';

const PLACES = { fridge: 'Fridge', counter: 'Counter', cupboard: 'Cupboard', freezer: 'Freezer', other: 'No storage time' };
const SOON = 3;

const MEAL_ERRORS: Record<string, string> = {
  offline: 'No signal. Try again when you have one.',
  'ai-off': 'Meal ideas are switched off right now.',
  'slow-down': 'Too many requests. Wait a minute and try again.',
};

function MealIdea({ foodIds }: { foodIds: string[] }) {
  const [state, setState] = useState<{ busy?: boolean; meal?: Meal | null; error?: string }>({});
  const ask = async () => {
    setState({ busy: true });
    try {
      setState(await getMeal(foodIds));
    } catch (error) {
      const code = error instanceof ApiFailure ? error.code : '';
      setState({ error: MEAL_ERRORS[code] ?? 'That did not work. Try again.' });
    }
  };
  const { busy, meal, error } = state;
  return (
    <section aria-live="polite">
      {meal && (
        <>
          <p className="dim">AI suggestion</p>
          <h2>{meal.title}</h2>
          <p className="dim">Uses {meal.uses.map((id) => FOOD_BY_ID.get(id)?.name).join(', ')}.</p>
          <ol className="steps">{meal.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
        </>
      )}
      {meal === null && <p className="dim">No meal idea for these foods.</p>}
      {error && <p className="dim">{error}</p>}
      <div className="btns">
        <button className="btn full" disabled={busy} onClick={ask}>{busy ? 'Thinking' : meal ? 'Another idea' : 'Suggest a meal'}</button>
      </div>
    </section>
  );
}

export function Fridge({ store, go }: { store: Store; go: Nav['go'] }) {
  const toast = useToast();
  const { fridge } = store.state;
  const here = eatFirst(fridge, FOOD_BY_ID, STORAGE, localDate());
  const ruleFor = (foodId: string | null) => {
    const food = foodId ? FOOD_BY_ID.get(foodId) : undefined;
    return food ? STORAGE[food.storage] : undefined;
  };
  const group = ({ item, daysLeft }: (typeof here)[number]) =>
    daysLeft !== null && daysLeft <= SOON ? 'Eat first' : PLACES[ruleFor(item.foodId)?.place ?? 'other'];
  const groups = ['Eat first', ...Object.values(PLACES)].filter((g) => here.some((h) => group(h) === g));
  const foods = here.flatMap((h) => FOOD_BY_ID.get(h.item.foodId ?? '') ?? []);
  const tossed = fridge.filter((i) => i.state === 'tossed');
  const kg = wastedKg(fridge, FOOD_BY_ID);
  const dollars = wastedDollars(fridge);
  const first = here[0] && group(here[0]) === 'Eat first' ? here[0].item.name : null;

  const mark = (key: string, to: 'ate' | 'tossed', name: string) => {
    store.set((s) => markItem(s, key, to));
    toast(to === 'ate' ? `${name} eaten` : `${name} tossed`, () => store.set((s) => markItem(s, key, 'here')));
  };

  return (
    <>
      <section id="stage">
        <TopBar title="Fridge" />
        <p className="big">{first ? `Eat this first: ${first}` : here.length ? 'Nothing urgent' : 'Nothing in here yet'}</p>
        {foods.length > 0 && <Scene id={foods.map((f) => f.id).join()} spec={{ kind: 'fridge', foods }} label="Your foods on the shelves of an open fridge" />}
        <div style={{ height: 24 }} />
      </section>
      <section id="panel" aria-label="Details">
        {groups.map((name) => (
          <section key={name}>
            <h2>{name}</h2>
            <div className="list">
              {here.filter((h) => group(h) === name).map(({ item, daysLeft }) => {
                const rule = ruleFor(item.foodId);
                return (
                  <div className="row" key={item.key}>
                    <Thumb food={FOOD_BY_ID.get(item.foodId ?? '')} />
                    <span style={{ flex: 1 }}>
                      <strong className="food">{item.name}</strong>
                      <small>
                        {daysLeft === null ? (rule?.text ?? 'Check the package') : daysLeft < 0 ? 'Past its usual time' : daysLeft === 0 ? 'Use today' : `About ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
                        {rule && <> (<a className="link" href={rule.sourceUrl} target="_blank" rel="noopener noreferrer">estimate</a>)</>}
                      </small>
                    </span>
                    <button className="sm" aria-label={`Ate the ${item.name}`} onClick={() => mark(item.key, 'ate', item.name)}>Ate</button>
                    <button className="sm" aria-label={`Tossed the ${item.name}`} onClick={() => mark(item.key, 'tossed', item.name)}>Tossed</button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {foods.length > 0 && <MealIdea foodIds={[...new Set(foods.map((f) => f.id))].slice(0, 30)} />}
        {!here.length && (
          <div className="btns"><button className="btn go full" onClick={() => go('add')}>Start a new shop</button></div>
        )}
        <section>
          <div className="sumline">
            <h2>Tossed so far</h2>
            <b>{tossed.length ? `${formatKg(kg)} kg${dollars ? `, $${dollars.toFixed(2)}` : ''}` : 'Nothing'}</b>
          </div>
          <p className="dim">
            {tossed.length ? `${tossed.map((i) => i.name).join(', ')}. These emissions happened, but nobody ate the food.` : 'When food gets thrown out, so does everything it took to get it here.'}
          </p>
        </section>
        {here.length > 0 && <section><p className="dim">Days are estimates from food safety guidance. If it looks or smells off, don't eat it.</p></section>}
      </section>
    </>
  );
}
