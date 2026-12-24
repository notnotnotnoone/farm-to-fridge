import { formatKg } from '../../../shared/emissions.ts';
import { FoodRow } from '../components/FoodRow.tsx';
import { Icon } from '../components/Icon.tsx';
import { RELATIONS, useBrandReplies } from '../components/Ownership.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import { groupByOwner } from '../owners.ts';
import type { Nav } from '../router.ts';
import { itemKg, type Store } from '../store.ts';
import { capital, countWord } from '../words.ts';

export function ViewSwitch({ current, go }: { current: 'basket' | 'owners'; go: Nav['go'] }) {
  return (
    <div className="seg" role="group" aria-label="View" data-on={current}>
      <button aria-pressed={current === 'basket'} onClick={() => go('basket')}>Foods</button>
      <button aria-pressed={current === 'owners'} onClick={() => go('owners')}>Brand owners</button>
    </div>
  );
}

const TOWERS = 9;

export function Owners({ store, go }: { store: Store; go: Nav['go'] }) {
  const { basket } = store.state;
  const branded = basket.flatMap((i) => (i.brand?.trim() ? [{ brand: i.brand.trim(), kg: itemKg(i), food: FOOD_BY_ID.get(i.foodId ?? '') }] : []));
  const rest = basket.filter((i) => !i.brand?.trim());
  const { replies, waiting, failed, retry } = useBrandReplies([...new Set(branded.map((b) => b.brand))]);
  const groups = groupByOwner(branded.flatMap((b) => {
    const reply = replies.get(b.brand);
    return reply ? [{ ...b, reply }] : [];
  }));
  const known = groups.filter((g) => g.owner !== 'Unknown');
  // The tower carries the food that adds the most to it.
  const foodOf = (group: (typeof groups)[number]) =>
    branded.filter((b) => group.brands.some((g) => g.brand === b.brand)).sort((a, b) => b.kg - a.kg)[0]?.food;
  const towers = known.filter((g) => g.kg > 0).slice(0, TOWERS).map((g) => ({ key: g.owner, kg: g.kg, food: foodOf(g) ?? null }));
  const brands = new Set(branded.map((b) => b.brand.toLowerCase())).size;
  const say = (n: number, word: string) => `${countWord(n)} ${n === 1 ? word : `${word}s`}`;

  return (
    <>
      <section id="stage">
        <TopBar title="Basket" right={<button className="chip" onClick={() => go('add')}>Add food</button>} />
        <h2 className="big">
          {!branded.length ? 'No brands in here' : waiting ? 'Finding who owns them' : <>{say(brands, 'brand')},<br />{say(known.length, 'owner').toLowerCase()}</>}
        </h2>
        <ViewSwitch current="owners" go={go} />
        {!waiting && towers.length > 0 && (
          <Scene id={JSON.stringify(towers.map((t) => [t.key, t.kg]))} spec={{ kind: 'owners', towers }} label="One tower for each owner, its height by emissions"
            onPick={(owner) => go('company', owner)} />
        )}
      </section>
      <section id="panel" aria-label="Details">
        {failed && (
          <section>
            <p>{failed}</p>
            <div className="btns"><button className="btn full" onClick={retry}>Try again</button></div>
          </section>
        )}
        {groups.length > 0 && (
          <section>
            <h2>Who’s behind each brand</h2>
            <p className="dim">A taller tower means more CO2e in your basket. Tap an owner to see more.</p>
            <div className="list kg">
              {groups.map((g) => {
                const guess = g.owner !== 'Unknown' && g.brands.some((b) => !b.verified);
                const through = g.brands.map((b) => b.brand + b.links.slice(0, -1).map((l) => `, ${RELATIONS[l.relation] || 'owned by'} ${l.company}`).join('') + (b.links.at(-1)?.relation === 'licensed' ? ', sold under licence' : '')).join('; ');
                return (
                  <FoodRow key={g.owner} title={g.owner === 'Unknown' ? 'Owner unknown' : g.owner} picture={<Thumb food={foodOf(g)} />}
                    detail={<>{through}{guess && <> <span className="tagline">AI guess</span></>}</>}
                    value={g.kg > 0 ? formatKg(g.kg) : undefined}
                    onOpen={g.owner === 'Unknown' ? undefined : () => go('company', g.owner)}
                    after={g.owner !== 'Unknown' && <span className="more"><Icon name="next" size={18} /></span>} />
                );
              })}
            </div>
          </section>
        )}
        {rest.length > 0 && (
          <section>
            <h2>No brand</h2>
            <p className="dim">{capital(rest.map((i) => i.name).join(', '))}.</p>
          </section>
        )}
        {groups.some((g) => g.brands.some((b) => b.chain.length && !b.verified)) && (
          <section><p className="dim">"AI guess" means it came from an AI model's memory and nobody checked it.</p></section>
        )}
        {!basket.length && (
          <section>
            <h2>Your basket is empty</h2>
            <p className="dim">Brands show up here once you add a food.</p>
            <div className="btns"><button className="btn go full" onClick={() => go('add')}>Add a food</button></div>
          </section>
        )}
      </section>
    </>
  );
}
