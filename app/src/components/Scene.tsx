import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { formatKg } from '../../../shared/emissions.ts';
import type { Food } from '../../../shared/types.ts';
import type { Spec } from '../scene/build.ts';
import type { LiveStage, Picture } from '../scene/stage.ts';
import { STAGE_INFO } from '../stages.tsx';

// three.js is loaded after the numbers are on screen.
const load = () => import('../scene/stage.ts');

// Roughly how wide each picture is for its height, so nothing jumps while it loads.
const RATIO: Record<Spec['kind'], number> = {
  trail: 0.94, basket: 1.36, scan: 1.02, fridge: 1.08, owners: 0.76, receipt: 0.72, compare: 0.62, farm: 0.9, company: 0.86,
};

// `id` changes when the picture should be built again.
export function Scene({ spec, id, label, onPick, lift = null, onHover, names, tag, instead = null, className = '' }: {
  spec: Spec; id: string; label: string; className?: string;
  onPick?: (key: string) => void;
  lift?: string | null;
  onHover?: (key: string | null) => void;
  names?: Record<string, string>;
  tag?: (key: string) => ReactNode;
  // Shown when the device can't draw the picture, if something in it was needed.
  instead?: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const live = useRef<LiveStage | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [off, setOff] = useState(false);

  useEffect(() => {
    let gone = false;
    load()
      .then(({ liveStage }) => {
        if (gone) return;
        live.current = liveStage();
        if (live.current) setPicture(live.current.show(spec, label));
        else setOff(true);
      })
      .catch(() => !gone && setOff(true)); // No picture: the lists below carry every number.
    return () => void (gone = true);
  }, [id]);
  useLayoutEffect(() => {
    if (picture && frame.current) live.current?.place(true, frame.current.closest<HTMLElement>('#stage'), frame.current);
  }, [picture]);
  useEffect(() => () => live.current?.leave(), []);
  useEffect(() => live.current?.lift(lift), [lift, picture]);

  if (off) return instead;
  return (
    <div className={`pw ${className}`}>
      <div className="pic" ref={frame} style={{ '--ar': picture?.ratio ?? RATIO[spec.kind] } as React.CSSProperties}>
        {onPick && !!picture?.hits.length && (
          <svg className="hits" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {picture.hits.map((h) => (
              <polygon key={h.key} points={h.points} onClick={() => onPick(h.key)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && onHover?.(h.key)} onPointerLeave={() => onHover?.(null)} />
            ))}
          </svg>
        )}
        {picture?.tags.map((t) => {
          if (tag) return <div key={t.key} data-tag={t.key} className="spot">{tag(t.key)}</div>;
          const inside = <>{t.stage ? STAGE_INFO[t.stage].label : (names?.[t.key] ?? t.key)}{t.kg !== undefined && <> <b>{formatKg(t.kg)}</b></>}</>;
          return onPick
            ? <button key={t.key} data-tag={t.key} className="tag" onClick={() => onPick(t.key)}>{inside}</button>
            : <span key={t.key} data-tag={t.key} className="tag">{inside}</span>;
        })}
      </div>
    </div>
  );
}

export function Thumb({ food }: { food: Food | undefined }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    if (food) import('../scene/thumbs.ts').then(({ thumbUrl }) => thumbUrl(food)).then((u) => !gone && setUrl(u)).catch(() => {});
    return () => void (gone = true);
  }, [food]);
  return url ? <img className="th" src={url} alt="" width={44} height={44} /> : <span className="th" />;
}
