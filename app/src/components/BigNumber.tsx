import { useEffect, useState } from 'react';
import { formatKg, kmDriven } from '../../../shared/emissions.ts';
import { plural } from '../words.ts';

const DIGITS = '0123456789';

// Each digit is a reel that rolls to its place, so a total visibly adds up.
function Reels({ text }: { text: string }) {
  const [shown, setShown] = useState('');
  useEffect(() => {
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => setShown(text))));
    return () => cancelAnimationFrame(id);
  }, [text]);
  return (
    <span className="reels" aria-hidden="true">
      {[...text].map((c, i) => {
        const place = text.length - i;
        if (!DIGITS.includes(c)) return <span key={`${place}${c}`}>{c}</span>;
        const at = shown.at(-place) ?? '0';
        return (
          <span key={place} className="reel">
            <span style={{ '--n': DIGITS.includes(at) ? at : 0, '--i': i } as React.CSSProperties}>
              {[...DIGITS].map((d) => <i key={d}>{d}</i>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function BigNumber({ kg, notIncluded = 0, driving = true, onExplain }: { kg: number; notIncluded?: number; driving?: boolean; onExplain?: () => void }) {
  const text = formatKg(kg);
  return (
    <>
      <div className="num">
        <b><span className="unseen">{text}</span><Reels text={text} /></b>
        <span>about<br />{onExplain ? <button className="what" aria-label="What does kg CO2e mean?" onClick={onExplain}>kg CO2e</button> : 'kg CO2e'}</span>
      </div>
      {driving && (
        <p className="sub">
          Like driving {kmDriven(kg)} km in a gas car
          {notIncluded > 0 && <><br />{plural(notIncluded, 'item')} not included</>}
        </p>
      )}
    </>
  );
}
