import { useState } from 'react';
import { formatKg, footprint } from '../../../shared/emissions.ts';
import { mergeReceipt, type ReceiptLine } from '../../../shared/receipt.ts';
import { ApiFailure, readReceipt } from '../api.ts';
import { FoodPicker } from '../components/FoodPicker.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import { RECEIPT_MESSAGES, shrinkPhoto } from '../photo.ts';
import type { Nav } from '../router.ts';
import { addReceipt, type Store } from '../store.ts';

type Row = ReceiptLine & { id: number };

export function Receipt({ store, go, back }: { store: Store; go: Nav['go']; back: Nav['back'] }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const toast = useToast();

  const read = async (file: File) => {
    setReading(true);
    setMessage('');
    try {
      const { lines } = await readReceipt(await shrinkPhoto(file));
      setRows(lines.map((line, id) => ({ ...line, id })));
    } catch (err) {
      setMessage(RECEIPT_MESSAGES[err instanceof ApiFailure ? err.code : ''] ?? "Couldn't read that. Try again.");
    }
    setReading(false);
  };

  const change = (id: number, patch: Partial<Row>) => setRows((all) => all!.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const drop = (id: number) => setRows((all) => all!.filter((r) => r.id !== id));

  const { added, already } = mergeReceipt(store.state.basket, rows ?? []) as { added: Row[]; already: Row[] };
  // Lines with no food come first: they are the ones that need a tap.
  const fresh = [...added].sort((a, b) => Number(a.foodId !== null) - Number(b.foodId !== null));

  const line = (row: Row) => {
    const food = row.foodId ? FOOD_BY_ID.get(row.foodId) : undefined;
    return (
      <div key={row.id} className="line">
        <div className="row">
          <button className="g" aria-expanded={editing === row.id} onClick={() => setEditing(editing === row.id ? null : row.id)}>
            <span>
              <strong className="food">{row.name}</strong>
              <small>{row.raw}</small>
            </span>
            <b>{food && row.grams > 0 ? formatKg(footprint(food, row.grams).total) : '?'}</b>
          </button>
          {(row.unsure || !food) && <span className="badge">Check</span>}
        </div>
        {(editing === row.id || !food) && (
          <div className="pick">
            {food ? <p>Matched to {food.name}.</p> : <p><strong>Which food is this?</strong></p>}
            <FoodPicker label="Pick the food" start={food ? '' : (row.name.split(/\s+/).at(-1) ?? '')}
              onPick={(picked) => { change(row.id, { foodId: picked.id, grams: row.grams || picked.typicalGrams, unsure: false }); setEditing(null); }} />
            {editing === row.id && (
              <>
                <label className="grams"><span>Name</span>
                  <input type="text" value={row.name} onChange={(e) => change(row.id, { name: e.target.value })} />
                </label>
                <label className="grams"><span>Weight in grams</span>
                  <input type="number" inputMode="numeric" min={1} max={50000} value={row.grams || ''}
                    onChange={(e) => change(row.id, { grams: Math.min(50_000, Math.max(0, Number(e.target.value))), gramsFrom: 'receipt' })} />
                </label>
              </>
            )}
            <div><button className="sm" onClick={() => drop(row.id)}>Not food, or not mine</button></div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <section id="stage">
        <TopBar title="Your receipt" onBack={back} />
        <p className="big" style={{ paddingBottom: 24 }}>
          {rows ? `${fresh.length} new ${fresh.length === 1 ? 'food' : 'foods'}${already.length ? `, ${already.length} already in` : ''}` : 'Add everything at once'}
        </p>
      </section>
      <section id="panel" aria-label="Details">
        {!rows && (
          <section>
            <h2>Photograph your receipt</h2>
            <p className="dim">The photo goes to an AI service to be read, and we don't keep it. Cover your card and loyalty numbers first.</p>
            {reading ? (
              <p className="notice" role="status">Reading your receipt. This takes about 15 seconds.</p>
            ) : (
              <label className="btn go full upload">
                Choose a photo
                <input type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) void read(file); e.target.value = ''; }} />
              </label>
            )}
            {message && <p className="notice" role="alert">{message}</p>}
          </section>
        )}
        {rows && (
          <>
            {fresh.length > 0 && (
              <section>
                <h2>New from this receipt</h2>
                <p className="dim">The small text is what the receipt says. Tap a line to fix it.</p>
                <div className="list">{fresh.map(line)}</div>
              </section>
            )}
            {already.length > 0 && (
              <section>
                <h2>Already in your basket</h2>
                <p className="dim">These won't be counted twice.</p>
                <div className="list muted">{already.map(line)}</div>
              </section>
            )}
            <div className="btns">
              <button className="btn go full" onClick={() => {
                store.set((s) => addReceipt(s, rows));
                toast(`${fresh.length} ${fresh.length === 1 ? 'food' : 'foods'} added`);
                go('basket');
              }}>{fresh.length ? `Add ${fresh.length} ${fresh.length === 1 ? 'food' : 'foods'}` : 'Back to basket'}</button>
              <button className="btn full" onClick={() => setRows(null)}>Try another photo</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
