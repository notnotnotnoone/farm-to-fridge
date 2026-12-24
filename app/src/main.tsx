import '@fontsource/rethink-sans/500.css';
import '@fontsource/rethink-sans/600.css';
import '@fontsource/rethink-sans/700.css';
import '@fontsource/rethink-sans/800.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Guard } from './components/Guard.tsx';
import './styles.css';

// Fetch the 3D parts once the first screen is up, before they are needed.
const later = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 1200));
later(() => setTimeout(() => import('./scene/thumbs.ts').then((t) => t.warmUp()).catch(() => {}), 1500));

createRoot(document.getElementById('root')!).render(
  <Guard fallback={
    <main style={{ color: '#fff', padding: 24 }}>
      <h1>Something went wrong</h1>
      <p>Your basket and fridge are still saved on this device.</p>
      <div className="btns">
        <button className="btn go full" onClick={() => { location.hash = 'add'; location.reload(); }}>Start again</button>
      </div>
    </main>
  }>
    <App />
  </Guard>,
);
