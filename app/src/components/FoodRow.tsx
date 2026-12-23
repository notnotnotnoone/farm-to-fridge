import type { ReactNode } from 'react';

export function FoodRow({ title, detail, value, onOpen, after, picture }: {
  picture?: ReactNode; title: ReactNode; detail?: ReactNode; value?: ReactNode; onOpen?: () => void; after?: ReactNode;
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
    <div className="row">
      {onOpen ? <button className="g" onClick={onOpen}>{text}</button> : <div className="g">{text}</div>}
      {after}
    </div>
  );
}
