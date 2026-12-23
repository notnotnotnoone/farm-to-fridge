import { footprint, formatKg } from '../../../shared/emissions.ts';
import { BrandChain, useBrandReplies } from '../components/Ownership.tsx';
import { Scene } from '../components/Scene.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import { groupByOwner } from '../owners.ts';
import type { Nav } from '../router.ts';
import type { Store } from '../store.ts';

export function ViewSwitch({ current, go }: { current: 'basket' | 'owners'; go: Nav['go'] }) {
  return (
    <div className="seg" role="group" aria-label="View">
      <button aria-pressed={current === 'basket'} onClick={() => go('basket')}>Foods</button>
      <button aria-pressed={current === 'owners'} onClick={() => go('owners')}>Owners</button>
    </div>
  );
}

export function Owners({ store, go }: { store: Store; go: Nav['go'] }) {
  const branded = store.state.basket.flatMap((i) => {
    const food = FOOD_BY_ID.get(i.foodId ?? '');
    return i.brand?.trim() ? [{ brand: i.brand.trim(), kg: food ? footprint(food, i.grams, i.local).total : 0 }] : [];
  });
  const unbranded = store.state.basket.length - branded.length;
  const { replies, waiting, failed, retry } = useBrandReplies([...new Set(branded.map((b) => b.brand))]);
  const groups = groupByOwner(branded.flatMap((b) => {
    const reply = replies.get(b.brand);
    return reply ? [{ ...b, reply }] : [];
  }));
  const towers = groups.filter((g) => g.kg > 0).slice(0, 6).map((g) => ({ key: g.owner, kg: g.kg }));

  return (
    <>
      <section id="stage">
        <TopBar title="Who owns it" />
        <ViewSwitch current="owners" go={go} />
        <p className="big">{waiting ? 'Looking up owners' : `${groups.length} ${groups.length === 1 ? 'owner' : 'owners'} in your basket`}</p>
        {!waiting && towers.length > 0 && (
          <Scene id={JSON.stringify(towers)} spec={{ kind: 'owners', towers }} label="One tower for each owner, its height by emissions"
            onPick={(owner) => document.getElementById(`owner-${owner}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })} />
        )}
        <div style={{ height: 24 }} />
      </section>
      <section id="panel" aria-label="Details">
        {failed && (
          <section>
            <p>{failed}</p>
            <div className="btns"><button className="btn full" onClick={retry}>Try again</button></div>
          </section>
        )}
        {groups.map((group) => (
          <section key={group.owner} id={`owner-${group.owner}`}>
            <div className="sumline">
              <h2>{group.owner}</h2>
              <b>{group.kg > 0 ? `${formatKg(group.kg)} kg` : ''}</b>
            </div>
            {group.brands.map((b) => <BrandChain key={b.brand} {...b} />)}
            {group.owner !== 'Unknown' && (
              <button className="link" onClick={() => go('company', group.owner)}>About {group.owner}</button>
            )}
          </section>
        ))}
        <section>
          {unbranded > 0 && <p className="dim">{unbranded} {unbranded === 1 ? 'food has' : 'foods have'} no brand, so no owner is shown.</p>}
          <p className="dim">"AI guess" means it came from an AI model's memory and nobody checked it.</p>
        </section>
      </section>
    </>
  );
}
