import { useState } from 'react';
import { formatKg } from '../../../shared/emissions.ts';
import { STAGES, type PerStage, type Stage } from '../../../shared/types.ts';
import { STAGE_INFO, StageDot } from '../stages.tsx';

// With `drivers`, a stage opens to show which items make it up.
export function StageList({ stages, says, hot, drivers }: {
  stages: PerStage; says?: Partial<Record<Stage, string>>; hot?: string | null; drivers?: (stage: Stage) => { name: string; kg: number }[];
}) {
  const [open, setOpen] = useState<Stage | null>(null);
  return (
    <div className="list kg">
      {STAGES.filter((s) => stages[s] > 0).map((s) => {
        const inside = (
          <>
            <StageDot stage={s} />
            <span style={{ flex: 1 }}>
              <strong>{STAGE_INFO[s].label}</strong>
              <small>{says?.[s] ?? STAGE_INFO[s].says}</small>
            </span>
            <b>{formatKg(stages[s])}</b>
          </>
        );
        if (!drivers) return <div className={hot === s ? 'row hot' : 'row'} key={s} id={`stage-${s}`}>{inside}</div>;
        return (
          <div key={s} id={`stage-${s}`} className="fold">
            <button className="row" aria-expanded={open === s} onClick={() => setOpen(open === s ? null : s)}>{inside}</button>
            {open === s && (
              <ul className="drivers">
                {drivers(s).map((d, i) => <li key={i}><span className="food">{d.name}</span><b>{formatKg(d.kg)}</b></li>)}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
