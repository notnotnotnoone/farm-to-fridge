import { Fragment } from 'react';
import { factsFor } from '../companies.ts';
import { sizeText } from '../words.ts';
import { formatKg } from '../../../shared/emissions.ts';
import { BrandChain, useBrandReplies } from '../components/Ownership.tsx';
import { FoodRow } from '../components/FoodRow.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, RATINGS } from '../data.ts';
import { groupByOwner, ownerKey, ownerRating } from '../owners.ts';
import type { Nav } from '../router.ts';
import { itemKg, type Store } from '../store.ts';

const TOP_SCORE = Math.max(...RATINGS.companies.map((c) => c.total));
const PARTS = { governance: 'Governance', sustainable: 'Environment', healthy: 'Nutrition', inclusive: 'Inclusion', coreSocial: 'Social basics' };

// `id` is the owner's name.
export function Company({ store, go, back, id }: { store: Store; go: Nav['go']; back: Nav['back']; id: string | null }) {
  const items = store.state.basket.filter((i) => i.brand?.trim());
  const { replies, waiting, failed, retry } = useBrandReplies([...new Set(items.map((i) => i.brand!.trim()))]);
  const mine = items.filter((i) => {
    const reply = replies.get(i.brand!.trim());
    return reply && ownerKey(groupByOwner([{ brand: i.brand!, kg: 0, reply }])[0]!.owner) === ownerKey(id ?? '');
  });
  const brands = groupByOwner(mine.map((i) => ({ brand: i.brand!.trim(), kg: 0, reply: replies.get(i.brand!.trim())! })))[0]?.brands ?? [];
  const rated = ownerRating(brands, RATINGS);

  const facts = factsFor(id ?? '');
  const inBasket = [...new Map(mine.map((i) => [i.brand!.trim(), FOOD_BY_ID.get(i.foodId ?? '') ?? null]))];
  const shown = facts
    ? facts.brands.map((b) => ({ key: b.name, shape: b.shape ?? null, food: FOOD_BY_ID.get(b.foodId ?? '') ?? null }))
    : inBasket.map(([key, food]) => ({ key, shape: null, food }));

  return (
    <>
      <section id="stage">
        <TopBar title={id ?? 'Company'} onBack={back} />
        <h2 className="big">{waiting && !facts ? 'Looking it up' : facts ? 'Some of what it owns' : 'In your basket'}</h2>
        {(facts || (!waiting && shown.length > 0)) && (
          <Scene id={shown.map((b) => b.key).join()} spec={{ kind: 'company', colour: facts?.colour ?? '#111a72', brands: shown }}
            label={`${id}'s head office, with a road to each brand: ${shown.map((b) => b.key).join(', ')}`} />
        )}
      </section>
      <section id="panel" aria-label="Details">
        {failed && (
          <section>
            <p>{failed}</p>
            <div className="btns"><button className="btn full" onClick={retry}>Try again</button></div>
          </section>
        )}
        {brands.length > 0 && (
          <section>
            <h2>The chain</h2>
            {brands.map((b) => <BrandChain key={b.brand} {...b} />)}
          </section>
        )}
        {facts && (
          <section>
            <h2>About {id}</h2>
            <p>Head office: {facts.office}.</p>
            {facts.facts.map((f) => <p key={f} className="para">{f}</p>)}
            <p className="dim">
              {facts.sources.length === 1 ? 'Source: ' : 'Sources: '}
              {facts.sources.map((s, i) => <Fragment key={s.url}>{i > 0 && ', '}<a className="link" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></Fragment>)}
            </p>
          </section>
        )}
        {rated ? (
          <section>
            <h2>Ranked {rated.tied ? 'joint ' : ''}{rated.rank} of {rated.outOf} food companies</h2>
            <p className="dim">It scores {rated.total} out of 100. The top company scores {TOP_SCORE}, so no big food company scores good.</p>
            <div className="bars wide">
              {Object.entries(PARTS).map(([key, label], i) => {
                const part = rated.parts[key as keyof typeof PARTS];
                return <div className="br" key={key} style={{ '--w': (part / 100).toFixed(3), '--i': i } as React.CSSProperties}><span>{label}</span><i>{part}</i></div>;
              })}
            </div>
            <p className="dim after">
              <a className="link" href={RATINGS.url} target="_blank" rel="noopener noreferrer">{RATINGS.source}</a>,{' '}
              <a className="link" href={RATINGS.licenceUrl} target="_blank" rel="noopener noreferrer">{RATINGS.licence}</a>
            </p>
          </section>
        ) : !waiting && !failed && (
          <section><h2>Not rated</h2><p className="dim">{mine.length ? 'It isn’t in the ranking of 346 food companies we use, or its link to your brand hasn’t been checked.' : 'Nothing in your basket is from this company.'}</p></section>
        )}
        {mine.length > 0 && (
          <section>
            <h2>In your basket</h2>
            <div className="list kg">
              {mine.map((item) => {
                const food = FOOD_BY_ID.get(item.foodId ?? '');
                return (
                  <FoodRow key={item.key} title={item.name} detail={food ? sizeText(item.grams, food) : 'Not matched to a food'} picture={<Thumb food={food} />}
                    value={itemKg(item) > 0 ? formatKg(itemKg(item)) : undefined} onOpen={() => go('item', item.key)} />
                );
              })}
            </div>
          </section>
        )}
      </section>
    </>
  );
}
