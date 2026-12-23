import { useEffect } from 'react';
import { Tabs } from './components/Tabs.tsx';
import { ToastProvider } from './components/Toast.tsx';
import { TopBar } from './components/TopBar.tsx';
import { useRoute } from './router.ts';

export default function App() {
  const { route, go, back } = useRoute();
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && document.querySelector('[aria-label="Back"]') && back();
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  });
  return (
    <ToastProvider>
      <div id="app" className="tabs" data-r={route.screen}>
        <Tabs current={route.screen} go={go} />
        <main>
          <section id="stage">
            <TopBar title="Farm to Fridge" />
          </section>
          <section id="panel" aria-label="Details" />
        </main>
      </div>
    </ToastProvider>
  );
}
