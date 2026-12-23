import { useState } from 'react';
import { formatKg } from '../../../shared/emissions.ts';
import { STAGES, type PerStage, type Stage } from '../../../shared/types.ts';
import { STAGE_INFO, StageDot } from '../stages.tsx';

// With `drivers`, a stage opens to show which items make it up.
export function StageList({ stages, drivers }: { stages: PerStage; drivers?: (stage: Stage) => { name: string; kg: number }[] }) {
  const [open, setOpen] = useState<Stage | null>(null);
  return (
    <div className="list">
      {STAGES.filter((s) => stages[s] > 0).map((s) => {
        const inside = (
          <>
            <StageDot stage={s} />
            <span style={{ flex: 1 }}>
              <strong>{STAGE_INFO[s].label}</strong>
              <small>{STAGE_INFO[s].says}</small>
            </span>
            <b>{formatKg(stages[s])}</b>
          </>
        );
        if (!drivers) return <div className="row" key={s} id={`stage-${s}`}>{inside}</div>;
        return (
          <div key={s} id={`stage-${s}`} style={{ borderTop: '1px solid var(--line)' }}>
            <button className="row" aria-expanded={open === s} onClick={() => setOpen(open === s ? null : s)}>{inside}</button>
            {open === s && (
              <ul className="drivers">
                {drivers(s).map((d, i) => <li key={i}><span>{d.name}</span><b>{formatKg(d.kg)}</b></li>)}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
