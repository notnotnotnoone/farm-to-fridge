import { footprint, formatKg } from '../../../shared/emissions.ts';
import { rankCompany } from '../../../shared/ranking.ts';
import { BrandChain, useBrandReplies } from '../components/Ownership.tsx';
import { FoodRow } from '../components/FoodRow.tsx';
import { Thumb } from '../components/Scene.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID, RATINGS } from '../data.ts';
import { groupByOwner, ownerKey, ownerRating } from '../owners.ts';
import type { Nav } from '../router.ts';
import type { Store } from '../store.ts';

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

  return (
    <>
      <section id="stage">
        <TopBar title={id ?? 'Company'} onBack={back} />
        <p className="big" style={{ paddingBottom: 24 }}>
          {waiting ? 'Looking up' : rated ? `Ranked ${rated.tied ? 'joint ' : ''}${rated.rank} of ${rated.outOf}` : 'Not rated'}
        </p>
      </section>
      <section id="panel" aria-label="Details">
        {failed && (
          <section>
            <p>{failed}</p>
            <div className="btns"><button className="btn full" onClick={retry}>Try again</button></div>
          </section>
        )}
        {rated && (
          <section>
            <h2>{rated.total} out of 100</h2>
            {Object.entries(PARTS).map(([key, label]) => (
              <p className="sumline" key={key}><span>{label}</span><b>{rated.parts[key as keyof typeof PARTS]}</b></p>
            ))}
            <p className="dim">The top company scores {TOP_SCORE} out of 100, so no big food company scores good.</p>
            <p className="dim">
              <a className="link" href={RATINGS.url} target="_blank" rel="noopener noreferrer">{RATINGS.source}</a>,{' '}
              <a className="link" href={RATINGS.licenceUrl} target="_blank" rel="noopener noreferrer">{RATINGS.licence}</a>
            </p>
          </section>
        )}
        {brands.length > 0 && (
          <section>
            <h2>Brands in your basket</h2>
            {brands.map((b) => <BrandChain key={b.brand} {...b} />)}
          </section>
        )}
        {mine.length > 0 && (
          <section>
            <h2>Your foods from them</h2>
            <div className="list">
              {mine.map((item) => {
                const food = FOOD_BY_ID.get(item.foodId ?? '');
                return (
                  <FoodRow key={item.key} title={item.name} detail={item.brand ?? ''} picture={<Thumb food={food} />}
                    value={food ? formatKg(footprint(food, item.grams, item.local).total) : ''} onOpen={() => go('item', item.key)} />
                );
              })}
            </div>
          </section>
        )}
        {!waiting && !failed && !mine.length && <p>Nothing in your basket is from this company.</p>}
      </section>
    </>
  );
}
