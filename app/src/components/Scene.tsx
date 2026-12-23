import { useEffect, useState } from 'react';
import { formatKg } from '../../../shared/emissions.ts';
import type { Food } from '../../../shared/types.ts';
import type { Spec } from '../scene/build.ts';
import type { Picture } from '../scene/render.ts';
import { STAGE_INFO } from '../stages.tsx';

// three.js is loaded after the numbers are on screen.
const load = () => import('../scene/render.ts');

// `id` changes when the picture should be drawn again.
export function Scene({ spec, id, onPick, label }: { spec: Spec; id: string; label: string; onPick?: (key: string) => void }) {
  const [picture, setPicture] = useState<Picture | null>(null);
  useEffect(() => {
    let gone = false;
    load()
      .then(({ renderPicture }) => !gone && setPicture(renderPicture(spec, 720)))
      .catch(() => {}); // No picture: the lists below carry every number.
    return () => void (gone = true);
  }, [id]);
  if (!picture) return null;
  return (
    <div className={`pw${picture.tags.length ? '' : ' nt'}`}>
      <div className="pic" style={{ '--ar': picture.width / picture.height } as React.CSSProperties}>
        <img src={picture.url} alt={label} />
        {onPick && picture.hits.length > 0 && (
          <svg className="hits" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {picture.hits.map((h) => <polygon key={h.key} points={h.points} onClick={() => onPick(h.key)} />)}
          </svg>
        )}
        {picture.tags.map((t) => (
          <button key={t.key} className="tag" style={{ left: `${Math.min(83, Math.max(17, t.x))}%`, top: `${t.y}%` }} onClick={() => onPick?.(t.key)}>
            {t.stage ? STAGE_INFO[t.stage].label : t.key} {t.kg !== undefined && <b>{formatKg(t.kg)}</b>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Thumb({ food }: { food: Food | undefined }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    if (food) load().then(({ thumbUrl }) => !gone && setUrl(thumbUrl({ kind: 'thumb', food }))).catch(() => {});
    return () => void (gone = true);
  }, [food]);
  return url ? <img className="th" src={url} alt="" /> : <span className="th" />;
}
