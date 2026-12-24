import { useEffect, useState } from 'react';

const SCREENS = ['add', 'basket', 'item', 'receipt', 'fridge', 'owners', 'company', 'compare', 'farm', 'about', 'demo'] as const;
export type Screen = (typeof SCREENS)[number];
export type Route = { screen: Screen; id: string | null };

export function parseRoute(hash: string): Route {
  const [screen, ...rest] = hash.replace(/^#/, '').split('/');
  if (!(SCREENS as readonly string[]).includes(screen!)) return { screen: 'add', id: null };
  let id: string | null = null;
  try {
    id = rest.length ? decodeURIComponent(rest.join('/')) : null;
  } catch {
    // A mangled address is read as no id.
  }
  return { screen: screen as Screen, id };
}

export const toHash = ({ screen, id }: Route) => `#${screen}${id === null ? '' : `/${encodeURIComponent(id)}`}`;

export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const read = () => setRoute(parseRoute(location.hash));
    addEventListener('popstate', read);
    addEventListener('hashchange', read);
    return () => {
      removeEventListener('popstate', read);
      removeEventListener('hashchange', read);
    };
  }, []);
  // Takes the place of the current screen, so Back never returns to it.
  const swap = (screen: Screen) => {
    history.replaceState(history.state, '', toHash({ screen, id: null }));
    setRoute({ screen, id: null });
  };
  const go = (screen: Screen, id: string | null = null) => {
    const next = { screen, id };
    if (toHash(next) === location.hash) return;
    history.pushState({ depth: (history.state?.depth ?? 0) + 1 }, '', toHash(next));
    setRoute(next);
    scrollTo(0, 0);
  };
  // Back inside the app; a page opened straight on a screen goes to Add.
  const back = () => (history.state?.depth ? history.back() : go('add'));
  return { route, go, swap, back };
}

export type Nav = ReturnType<typeof useRoute>;
