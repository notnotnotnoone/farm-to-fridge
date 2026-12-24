import { useRef, useState } from 'react';
import { formatKg, footprint } from '../../../shared/emissions.ts';
import { mergeReceipt, type ReceiptLine } from '../../../shared/receipt.ts';
import { ApiFailure, readReceipt } from '../api.ts';
import { FoodPicker } from '../components/FoodPicker.tsx';
import { Scene, Thumb } from '../components/Scene.tsx';
import { useToast } from '../components/Toast.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FOOD_BY_ID } from '../data.ts';
import { DEMO_RECEIPT, SAVED_RECEIPT } from '../demo.ts';
import { RECEIPT_MESSAGES, shrinkPhoto } from '../photo.ts';
import type { Nav } from '../router.ts';
import { addReceipt, type Store } from '../store.ts';
import { plural, sizeText } from '../words.ts';

type Row = ReceiptLine & { id: number };

export function Receipt({ store, go, back }: { store: Store; go: Nav['go']; back: Nav['back'] }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [reading, setReading] = useState<'theirs' | 'sample' | false>(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);
  // Only the latest reading counts, so one that was skipped can't come back.
  const latest = useRef(0);
  const [editing, setEditing] = useState<number | null>(null);
  const toast = useToast();

  const show = (lines: ReceiptLine[], isSaved: boolean) => {
    setRows(lines.map((line, id) => ({ ...line, id })));
    setSaved(isSaved);
    setReading(false);
  };
  const read = async (file: File | null) => {
    const mine = ++latest.current;
    setReading(file ? 'theirs' : 'sample');
    setMessage('');
    try {
      const photo = file ?? (await (await fetch(DEMO_RECEIPT)).blob());
      const { lines } = await readReceipt(await shrinkPhoto(photo));
      if (mine === latest.current) show(lines, false);
      return;
    } catch (err) {
      if (mine !== latest.current) return;
      if (!file) return show(SAVED_RECEIPT, true);
      setMessage(RECEIPT_MESSAGES[err instanceof ApiFailure ? err.code : ''] ?? "Couldn't read that. Try again.");
    }
    setReading(false);
  };

  const skip = () => {
    latest.current++;
    show(SAVED_RECEIPT, true);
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
            <Thumb food={food} />
            <span>
              <strong className="food">{row.name}{food && row.grams > 0 && `, ${sizeText(row.grams, food)}`}</strong>
              <small>{row.raw}</small>
            </span>
            {(row.unsure || !food) && <span className="badge">Check</span>}
            <b>{food && row.grams > 0 ? formatKg(footprint(food, row.grams).total) : '?'}</b>
          </button>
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
        <h2 className="big">
          {reading ? 'Reading your receipt' : !rows ? 'Add everything at once'
            : fresh.length ? <>{plural(fresh.length, 'new food')}{already.length > 0 && <>,<br />{already.length} already in</>}</>
              : 'You’ve already scanned everything'}
        </h2>
        <div className="rcpt">
          <Scene id={rows ? `read-${rows.length}` : reading ? 'reading' : 'blank'} className="nt" label="A receipt coming out of a printer"
            spec={{ kind: 'receipt', reading: !!reading, lines: rows && [...fresh, ...already].map((r) => ({ unsure: r.unsure || !r.foodId })) }} />
        </div>
      </section>
      <section id="panel" aria-label="Details">
        {!rows && store.demo && (
          <section>
            <h2>A receipt to try</h2>
            <p className="dim">Made up for this demo. AI reads the picture, works out the short names and skips what isn’t food.</p>
            <img className="paper" src={DEMO_RECEIPT} width={720} height={1510} alt="A sample grocery receipt with 19 foods, a paper bag and toothpaste" />
          </section>
        )}
        {!rows && (
          <section>
            <h2>Photograph your receipt</h2>
            <p className="dim">The photo goes to an AI service to be read, and we don't keep it. Cover your card and loyalty numbers first.</p>
            {reading && <p className="notice" role="status">Reading your receipt. This takes about 15 seconds.</p>}
            {message && <p className="notice" role="alert">{message}</p>}
          </section>
        )}
        {rows && (
          <>
            {saved && <section><p className="notice">This is a saved example of a reading, not a live one.</p></section>}
            {fresh.length > 0 && (
              <section>
                <h2>New from this receipt</h2>
                <p className="dim">The small text is what the receipt says. Tap a line to fix it.</p>
                <div className="list kg">{fresh.map(line)}</div>
              </section>
            )}
            {already.length > 0 && (
              <section>
                <h2>Already in your basket</h2>
                <p className="dim">These won't be counted twice.</p>
                <div className="list kg muted">{already.map(line)}</div>
              </section>
            )}
            <section><button className="link" onClick={() => setRows(null)}>Try another photo</button></section>
          </>
        )}
      </section>
      <section id="act" aria-label="Receipt">
        {rows ? (
          <button className={fresh.length ? 'btn go full' : 'btn full'} onClick={() => {
            store.set((s) => addReceipt(s, rows));
            if (fresh.length) toast(`${plural(fresh.length, 'food')} added`);
            go('basket');
          }}>{fresh.length ? `Add ${plural(fresh.length, 'food')}` : 'Back to basket'}</button>
        ) : (
          <>
            {store.demo && <button className="btn go full" disabled={reading === 'theirs'} onClick={reading ? skip : () => void read(null)}>{reading === 'sample' ? 'Skip the wait' : 'Read this receipt'}</button>}
            <label className={`btn full upload${store.demo ? '' : ' go'}`} aria-disabled={!!reading}>
              {reading ? 'Reading…' : store.demo ? 'Use your own photo' : 'Take or choose a photo'}
              <input type="file" accept="image/*" disabled={!!reading} onChange={(e) => { const file = e.target.files?.[0]; if (file) void read(file); e.target.value = ''; }} />
            </label>
          </>
        )}
      </section>
    </>
  );
}
