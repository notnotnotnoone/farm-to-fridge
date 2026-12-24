import { Fragment, useEffect, useState } from 'react';
import type { BrandReply } from '../../../server/brands.ts';
import { ApiFailure, getBrand } from '../api.ts';
import { Icon } from './Icon.tsx';
import { isCanadian, stepsTo, type OwnedBrand } from '../owners.ts';

const replies = new Map<string, BrandReply>();

// Looks brands up one at a time and keeps the answers, to stay gentle on a weak signal.
export function useBrandReplies(brands: string[]) {
  const [, setDone] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const wanted = JSON.stringify(brands);
  useEffect(() => {
    let gone = false;
    setFailed(null);
    void (async () => {
      for (const brand of brands) {
        if (gone || replies.has(brand)) continue;
        try {
          replies.set(brand, await getBrand(brand));
        } catch (error) {
          const code = error instanceof ApiFailure ? error.code : '';
          if (code === 'bad-request') replies.set(brand, { status: 'unknown' });
          else if (!gone) return setFailed(code === 'offline' ? 'No signal. Owners could not be looked up.' : 'Owners could not be looked up right now.');
        }
        if (!gone) setDone((n) => n + 1);
      }
    })();
    return () => void (gone = true);
  }, [wanted, attempt]);
  const waiting = !failed && brands.some((b) => !replies.has(b));
  return { replies, waiting, failed, retry: () => setAttempt((n) => n + 1) };
}

export const RELATIONS = { owned: '', 'part-owned': 'partly owned by', licensed: 'sold under licence by' };

// Brand to parent, left to right. A dashed step is not full ownership, and says what it is.
export function BrandChain({ brand, chain, verified, links }: OwnedBrand) {
  const top = chain.at(-1);
  const steps = stepsTo(chain, 'Nestlé');
  const sources = [...new Map(links.filter((l) => l.sourceUrl).map((l) => [l.sourceUrl, l.company]))];
  return (
    <div className="holding">
      <div className="chain">
        <span>{brand}</span>
        {links.map((link, i) => (
          <Fragment key={i}>
            {RELATIONS[link.relation] ? <small>{RELATIONS[link.relation]}</small> : <Icon name="next" size={18} />}
            <span className={link.relation}><span className="unseen">owned by </span>{link.company}</span>
          </Fragment>
        ))}
      </div>
      {!chain.length && <p className="dim">Owner unknown.</p>}
      {(chain.length > 0 && !verified || top && isCanadian(top)) && (
        <p className="notes">
          {chain.length > 0 && !verified && <span className="tagline">AI guess</span>}
          {top && isCanadian(top) && <span className="tagline">Canadian-owned</span>}
        </p>
      )}
      {steps !== null && <p className="dim">{steps} {steps === 1 ? 'step' : 'steps'} from Nestlé</p>}
      {sources.length > 0 && (
        <p className="dim">
          {sources.length === 1 ? 'Source: ' : 'Sources: '}
          {sources.map(([url, company], i) => <Fragment key={url}>{i > 0 && ', '}<a className="link" href={url} target="_blank" rel="noopener noreferrer">{company}</a></Fragment>)}
        </p>
      )}
    </div>
  );
}
