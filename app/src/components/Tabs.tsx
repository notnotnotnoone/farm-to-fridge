import type { Nav, Screen } from '../router.ts';

const TABS = [['add', 'Add'], ['basket', 'Basket'], ['fridge', 'Fridge']] as const;

export function Tabs({ current, go }: { current: Screen; go: Nav['go'] }) {
  const tab = current === 'owners' ? 'basket' : current;
  return (
    <nav aria-label="Main">
      <span className="brand">Farm to Fridge</span>
      {TABS.map(([screen, label]) => (
        <button key={screen} aria-current={tab === screen ? 'page' : undefined} onClick={() => go(screen)}>
          {label}
        </button>
      ))}
    </nav>
  );
}
