import type { ReactNode } from 'react';

export function FoodRow({ title, detail, value, onOpen, after, picture, hot, onHover }: {
  picture?: ReactNode; title: ReactNode; detail?: ReactNode; value?: ReactNode; onOpen?: () => void; after?: ReactNode;
  hot?: boolean; onHover?: (over: boolean) => void;
}) {
  const text = (
    <>
      {picture}
      <span>
        <strong className="food">{title}</strong>
        {detail && <small>{detail}</small>}
      </span>
      {value !== undefined && <b>{value}</b>}
    </>
  );
  return (
    <div className={hot ? 'row hot' : 'row'} onPointerEnter={(e) => e.pointerType === 'mouse' && onHover?.(true)} onPointerLeave={() => onHover?.(false)}>
      {onOpen ? <button className="g" onClick={onOpen}>{text}</button> : <div className="g">{text}</div>}
      {after}
    </div>
  );
}
