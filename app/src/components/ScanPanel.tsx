import { lazy, Suspense, useRef, useState } from 'react';
import { footprint, formatKg, kmDriven } from '../../../shared/emissions.ts';
import { ApiFailure, getProduct } from '../api.ts';
import { Guard } from './Guard.tsx';
import { FOOD_BY_ID } from '../data.ts';
import type { Nav } from '../router.ts';
import { createScanGate, itemFromProduct } from '../scan.ts';
import { addItem, type Store } from '../store.ts';
import type { ProductReply } from '../../../server/products.ts';
import { useToast } from './Toast.tsx';

// Loaded on the first tap, so the barcode reader never delays the app.
const Scanner = lazy(() => import('./Scanner.tsx'));

const MESSAGES: Record<string, string> = {
  offline: 'No signal. Search by name instead.',
  'slow-down': 'Too many scans in a minute. Wait a moment, or search by name.',
  'bad-barcode': "That isn't a full barcode. Check the digits.",
};

export type Pending = { name: string; brand: string | null };

export function ScanPanel({ store, go, onPick }: { store: Store; go: Nav['go']; onPick: (product: Pending) => void }) {
  const [camera, setCamera] = useState<'off' | 'on' | 'unavailable'>('off');
  const [typed, setTyped] = useState('');
  const [reply, setReply] = useState<ProductReply | null>(null);
  const [message, setMessage] = useState('');
  const gate = useRef(createScanGate());
  const latest = useRef(0);
  const toast = useToast();

  const look = async (code: string, format?: string) => {
    const mine = ++latest.current;
    setMessage('Looking it up…');
    setReply(null);
    try {
      const answer = await getProduct(code, format);
      if (mine !== latest.current) return;
      setReply(answer);
      setMessage('');
    } catch (err) {
      if (mine !== latest.current) return;
      setMessage(MESSAGES[err instanceof ApiFailure ? err.code : ''] ?? "Couldn't look that up. Search by name instead.");
    }
  };
  const seen = (code: string, format: string) => {
    if (gate.current(code, Date.now())) void look(code, format);
  };
  const add = () => {
    const item = reply && itemFromProduct(reply);
    if (!item) return;
    store.set((s) => addItem(s, item));
    toast(`${item.name} added`);
    setReply(null);
  };
  const food = reply?.status === 'found' ? FOOD_BY_ID.get(reply.foodId) : undefined;
  const kg = reply?.status === 'found' && food ? footprint(food, reply.grams).total : 0;

  return (
    <section>
      <h2>Scan a barcode</h2>
      {camera === 'on' && (
        <Guard onError={() => setCamera('unavailable')}>
          <Suspense fallback={<p className="dim">Starting the camera…</p>}>
            <Scanner onCode={seen} onUnavailable={() => setCamera('unavailable')} />
          </Suspense>
        </Guard>
      )}
      {camera === 'unavailable' && <p className="dim">No camera. Type the number under the bars, or search below.</p>}
      <div className="btns">
        <button className="btn go full" onClick={() => setCamera(camera === 'on' ? 'off' : 'on')}>
          {camera === 'on' ? 'Stop the camera' : 'Scan with the camera'}
        </button>
      </div>
      <form className="find" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) void look(typed.trim()); }}>
        <input inputMode="numeric" placeholder="Type the barcode" aria-label="Type the barcode" autoComplete="off"
          value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button className="sm" type="submit">Look up</button>
      </form>

      <div aria-live="polite">
        {message && <p className="notice">{message}</p>}
        {reply?.status === 'found' && food && (
          <div className="pick">
            <h2>{reply.name}</h2>
            <p>About {formatKg(kg)} kg CO2e</p>
            <p className="dim">Like driving {kmDriven(kg)} km. {reply.closest ? 'Closest match' : 'Matched'}: {food.name}, {reply.grams} g.</p>
            <div>
              <button className="sm" onClick={add}>Add to basket</button>
              <button className="sm" onClick={() => go('item', food.id)}>See its trail</button>
            </div>
          </div>
        )}
        {reply?.status === 'no-match' && (
          <div className="pick">
            <h2>{reply.name}</h2>
            <p>We couldn't match this one. Pick the food and we'll use it.</p>
            <div>
              <button className="sm" onClick={() => { onPick({ name: reply.name, brand: reply.brand }); setReply(null); }}>Pick the food</button>
              <button className="sm" onClick={add}>Add without a figure</button>
            </div>
          </div>
        )}
        {reply?.status === 'unknown-product' && <p className="notice">That barcode isn't in the product list. Search by name instead.</p>}
        {reply?.status === 'in-store' && <p className="notice">That code was printed by the store. Search by name instead.</p>}
      </div>
    </section>
  );
}
