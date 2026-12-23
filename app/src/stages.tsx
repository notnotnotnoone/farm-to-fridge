import type { Stage } from '../../shared/types.ts';

export const STAGE_INFO: Record<Stage, { label: string; colour: string; says: string; icon: React.ReactNode }> = {
  farm: { label: 'Farm', colour: '#ff8a47', says: 'Growing crops and raising animals.',
    icon: <path d="M4 20V10l8-6 8 6v10zM9.5 20v-6h5v6" /> },
  factory: { label: 'Factory', colour: '#ffd23f', says: 'Processing it into the food you buy.',
    icon: <path d="M3 20V11l5 3v-3l5 3V5h5l2 15z" /> },
  packaging: { label: 'Packaging', colour: '#e1e4fb', says: 'Making the packaging around it.',
    icon: <path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9" /> },
  transport: { label: 'Transport', colour: '#8fdcff', says: 'Moving it from farm to factory to store.',
    icon: <><path d="M2 6h12v10H2zM14 9h4l4 4v3h-8z" /><circle cx="7" cy="17.5" r="2" /><circle cx="17.5" cy="17.5" r="2" /></> },
  store: { label: 'Store', colour: '#ffa3cb', says: 'Lights and fridges at the store.',
    icon: <path d="M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5" /> },
  home: { label: 'Home', colour: '#b9a3ff', says: 'Storing and preparing it.',
    icon: <><rect x="6" y="3" width="12" height="18" rx="2" /><path d="M6 10h12M9 6v1.5M9 13v3" /></> },
};

export function StageDot({ stage }: { stage: Stage }) {
  return (
    <span className="dot" style={{ background: STAGE_INFO[stage].colour }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{STAGE_INFO[stage].icon}</svg>
    </span>
  );
}
