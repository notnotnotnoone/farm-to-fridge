import { Fragment, useState } from 'react';
import type { Meal } from '../../../server/meals.ts';
import { formatKg } from '../../../shared/emissions.ts';
import { eatFirst, wastedKg } from '../../../shared/fridge.ts';
import { ApiFailure, getMeal } from '../api.ts';
import { Scene, Thumb } from '../components/Scene.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, STORAGE } from '../data.ts';
import { savedMeal } from '../demo.ts';
import type { Nav } from '../router.ts';
import { localDate, markItem, wastedDollars, type Store } from '../store.ts';
import { capital, plural } from '../words.ts';

const SOURCES: Record<string, string> = {
  'www.canada.ca': 'Health Canada', 'hgic.clemson.edu': 'Clemson Extension', 'pubs.nmsu.edu': 'New Mexico State University', 'extension.oregonstate.edu': 'Oregon State University',
};
const PLACES = { fridge: 'Later', counter: 'Counter', cupboard: 'Cupboard', freezer: 'Freezer', other: 'No storage time' };
const SOON = 3;

const MEAL_ERRORS: Record<string, string> = {
  offline: 'No signal. Try again when you have one.',
  'ai-off': 'Meal ideas are switched off right now.',
  'slow-down': 'Too many requests. Wait a minute and try again.',
};

function MealIdea({ foodIds, demo }: { foodIds: string[]; demo: boolean }) {
  const [state, setState] = useState<{ busy?: boolean; meal?: Meal | null; saved?: boolean; error?: string }>({});
  const ask = async () => {
    setState({ busy: true });
    try {
      setState(await getMeal(foodIds));
    } catch (error) {
      const example = demo ? savedMeal(foodIds, state.meal?.title) : null;
      if (example) return setState({ meal: example, saved: true });
      const code = error instanceof ApiFailure ? error.code : '';
      setState({ error: MEAL_ERRORS[code] ?? 'That did not work. Try again.' });
    }
  };
  const { busy, meal, saved, error } = state;
  return (
    <section aria-live="polite">
      <h2>{meal ? `Tonight: ${meal.title}` : 'What’s for dinner?'}</h2>
      {meal ? (
        <>
          <p>Uses your {meal.uses.map((id) => FOOD_BY_ID.get(id)?.name).join(', ')}.</p>
          <ol className="steps">{meal.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
          <p className="dim">{saved ? 'The AI didn’t answer, so this is a saved example.' : 'AI suggestion, starting with what goes off first.'}</p>
        </>
      ) : <p className="dim">{error ?? (meal === null ? 'No meal idea for these foods.' : 'Get an idea that starts with what goes off first.')}</p>}
      <div className="btns">
        <button className="btn full" disabled={busy} onClick={ask}>{busy ? 'Thinking…' : meal ? 'Another idea' : 'Suggest a meal'}</button>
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
  // Only what belongs in a fridge goes on its shelves.
  const cold = here.flatMap(({ item }) => {
    const food = FOOD_BY_ID.get(item.foodId ?? '');
    return food && ruleFor(food.id)?.place === 'fridge' ? [{ key: item.key, food }] : [];
  });
  const sources = [...new Map(here.flatMap(({ item }) => {
    const url = ruleFor(item.foodId)?.sourceUrl;
    return url ? [[SOURCES[new URL(url).hostname] ?? new URL(url).hostname, url] as const] : [];
  }))];
  const waiting = store.state.basket.length > 0;
  const tossed = fridge.filter((i) => i.state === 'tossed');
  const kg = wastedKg(fridge, FOOD_BY_ID);
  const dollars = wastedDollars(fridge);
  const next = here[0] && (FOOD_BY_ID.get(here[0].item.foodId ?? '')?.name ?? here[0].item.name);
  const urgent = here[0] && group(here[0]) === 'Eat first';

  const mark = (key: string, to: 'ate' | 'tossed', name: string) => {
    store.set((s) => markItem(s, key, to));
    toast(`${capital(name)} ${to === 'ate' ? 'eaten' : 'tossed'}`, () => store.set((s) => markItem(s, key, 'here')));
  };

  return (
    <>
      <section id="stage">
        <TopBar title="Fridge" right={<button className="chip" onClick={() => go('basket')}>See basket</button>} />
        <h2 className="big">{!fridge.length ? 'Nothing in here yet' : !here.length ? 'All eaten up' : urgent ? `Eat the ${next} first` : `Next up: ${next}`}</h2>
        <Scene id={cold.map((c) => c.key).join() || 'empty'} spec={{ kind: 'fridge', items: cold }} className="nt" label="An open fridge with your chilled foods on its shelves" />
      </section>
      <section id="panel" aria-label="Details">
        {foods.length > 0 && <MealIdea foodIds={[...new Set(foods.map((f) => f.id))].slice(0, 30)} demo={store.demo} />}
        {groups.map((name, i) => (
          <section key={name}>
            <h2>{name}</h2>
            {i === 0 && <p className="dim">When one is gone, tell us if you ate it or tossed it.</p>}
            <div className="list">
              {here.filter((h) => group(h) === name).map(({ item, daysLeft }) => {
                const rule = ruleFor(item.foodId);
                return (
                  <div className="row" key={item.key}>
                    <Thumb food={FOOD_BY_ID.get(item.foodId ?? '')} />
                    <span style={{ flex: 1 }}>
                      <strong className="food">{item.name}</strong>
                      <small>
                        {daysLeft === null ? (rule?.sourceUrl ? `Keeps ${rule.text}` : 'Check the package') : daysLeft < 0 ? 'Past its usual time' : daysLeft === 0 ? 'Use today' : `About ${plural(daysLeft, 'day')} left`}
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
        {!here.length && (
          <section>
            <h2>{fridge.length ? 'Nothing left to eat' : 'Know what to eat first'}</h2>
            <p className="dim">{waiting ? 'When you finish shopping, move your basket here. We’ll sort it by what goes off first.' : 'Add food to your basket, then move it here when you finish shopping. We’ll sort it by what goes off first.'}</p>
            <div className="btns"><button className="btn go full" onClick={() => go(waiting ? 'basket' : 'add')}>{waiting ? 'Go to your basket' : 'Add a food'}</button></div>
          </section>
        )}
        {fridge.length > 0 && <section>
          <div className="sumline">
            <h2>Tossed so far</h2>
            <b>{tossed.length ? `${formatKg(kg)} kg CO2e${dollars ? `, $${dollars.toFixed(2)}` : ''}` : '0 kg'}</b>
          </div>
          <p className="dim">
            {tossed.length ? `${capital(tossed.map((i) => i.name).join(', '))}. These emissions happened, but nobody ate the food.` : 'When food gets thrown out, so does everything it took to get it here.'}
          </p>
        </section>}
        {here.length > 0 && (
          <section>
            <p className="dim">
              Days are estimates from food safety guidance. If it looks or smells off, don't eat it.
              {sources.length > 0 && <> Sources: {sources.map(([name, url], i) => <Fragment key={name}>{i > 0 && ', '}<a className="link" href={url} target="_blank" rel="noopener noreferrer">{name}</a></Fragment>)}.</>}
            </p>
          </section>
        )}
      </section>
    </>
  );
}
