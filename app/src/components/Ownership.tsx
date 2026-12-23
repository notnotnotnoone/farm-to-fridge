import { useEffect, useState } from 'react';
import type { BrandReply } from '../../../server/brands.ts';
import { ApiFailure, getBrand } from '../api.ts';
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

const RELATIONS = { owned: 'owned by', 'part-owned': 'partly owned by', licensed: 'made under licence by' };

export function BrandChain({ brand, chain, verified, links }: OwnedBrand) {
  const top = chain.at(-1);
  const steps = stepsTo(chain, 'Nestlé');
  return (
    <div className="holding">
      <p><strong>{brand}</strong> {chain.length > 0 && !verified && <span className="tagline">AI guess</span>}</p>
      {!chain.length && <p className="dim">Owner unknown.</p>}
      <ul>
        {links.map((link, i) => (
          <li key={i} className={link.relation}>
            {RELATIONS[link.relation]} <b>{link.company}</b>
            {link.sourceUrl && <> (<a className="link" href={link.sourceUrl} target="_blank" rel="noopener noreferrer">source</a>)</>}
          </li>
        ))}
      </ul>
      {top && isCanadian(top) && <p><span className="tagline">Canadian-owned</span></p>}
      {steps !== null && <p className="dim">{steps} {steps === 1 ? 'step' : 'steps'} from Nestlé</p>}
    </div>
  );
}
