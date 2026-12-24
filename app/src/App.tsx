import { useEffect, useLayoutEffect, useRef } from 'react';
import { DemoBar } from './components/DemoBar.tsx';
import { Tabs } from './components/Tabs.tsx';
import { ToastProvider } from './components/Toast.tsx';
import { useRoute, type Screen } from './router.ts';
import { About } from './screens/About.tsx';
import { Add } from './screens/Add.tsx';
import { Basket } from './screens/Basket.tsx';
import { Company } from './screens/Company.tsx';
import { Compare } from './screens/Compare.tsx';
import { Farm } from './screens/Farm.tsx';
import { Fridge } from './screens/Fridge.tsx';
import { Owners } from './screens/Owners.tsx';
import { Item } from './screens/Item.tsx';
import { Receipt } from './screens/Receipt.tsx';
import { useStore } from './store.ts';

const HAS_TABS: Screen[] = ['add', 'basket', 'fridge', 'owners'];

export default function App() {
  const { route, go, swap, back } = useRoute();
  const store = useStore();
  // "#demo" is a link to share: it opens a fresh demo, then becomes the basket.
  useLayoutEffect(() => {
    if (route.screen !== 'demo') return;
    store.startDemo();
    swap('basket');
  }, [route.screen]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && document.querySelector('[aria-label="Back"]') && back();
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  });
  // Move to the new screen's heading, so a screen reader and the keyboard start there.
  const shown = useRef(`${route.screen}/${route.id}`);
  useEffect(() => {
    const next = `${route.screen}/${route.id}`;
    if (shown.current === next) return;
    shown.current = next;
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [route.screen, route.id]);
  return (
    <ToastProvider>
      <div id="app" className={HAS_TABS.includes(route.screen) ? 'tabs' : ''} data-r={route.screen}>
        {store.demo && <DemoBar onRestart={() => go('demo')} onLeave={() => { store.leaveDemo(); go('add'); }} />}
        <Tabs current={route.screen} go={go} inBasket={store.state.basket.length} />
        <main key={`${route.screen}/${route.id}`}>
          {route.screen === 'demo' ? null
            : route.screen === 'basket' ? <Basket store={store} go={go} />
            : route.screen === 'item' ? <Item store={store} go={go} back={back} id={route.id} />
            : route.screen === 'compare' ? <Compare go={go} back={back} id={route.id} />
            : route.screen === 'farm' ? <Farm store={store} go={go} back={back} id={route.id} />
            : route.screen === 'about' ? <About back={back} />
            : route.screen === 'receipt' ? <Receipt store={store} go={go} back={back} />
            : route.screen === 'company' ? <Company store={store} go={go} back={back} id={route.id} />
            : route.screen === 'owners' ? <Owners store={store} go={go} />
            : route.screen === 'fridge' ? <Fridge store={store} go={go} />
            : <Add store={store} go={go} />}
        </main>
      </div>
    </ToastProvider>
  );
}
