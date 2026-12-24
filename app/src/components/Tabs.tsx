import { useLayoutEffect, useRef, useState } from 'react';
import type { Nav, Screen } from '../router.ts';

const TABS = [['add', 'Add'], ['basket', 'Basket'], ['fridge', 'Fridge']] as const;

export function Tabs({ current, go, inBasket }: { current: Screen; go: Nav['go']; inBasket: number }) {
  const tab = current === 'owners' ? 'basket' : current;
  const nav = useRef<HTMLElement>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(null);
  // One marker slides between the tabs.
  useLayoutEffect(() => {
    const read = () => {
      const on = nav.current?.querySelector<HTMLElement>('[aria-current]');
      setMark(on ? { left: on.offsetLeft, width: on.offsetWidth } : null);
    };
    read();
    addEventListener('resize', read);
    void document.fonts?.ready.then(read);
    return () => removeEventListener('resize', read);
  }, [tab, inBasket]);
  return (
    <nav aria-label="Main" ref={nav}>
      <span className="brand">Farm to Fridge</span>
      {mark && <span className="mark" aria-hidden="true" style={{ left: mark.left, width: mark.width }} />}
      {TABS.map(([screen, label]) => (
        <button key={screen} aria-current={tab === screen ? 'page' : undefined} onClick={() => go(screen)}>
          {label}{screen === 'basket' && inBasket > 0 && <i className="count" aria-hidden="true">{inBasket}</i>}
        </button>
      ))}
    </nav>
  );
}
