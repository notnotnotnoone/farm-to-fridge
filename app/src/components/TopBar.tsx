import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';

export function TopBar({ title, onBack, right }: { title: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <div className="top">
      {onBack && (
        <button className="round" aria-label="Back" onClick={onBack}>
          <Icon name="back" />
        </button>
      )}
      <h1 tabIndex={-1}>{title}</h1>
      {right}
    </div>
  );
}
