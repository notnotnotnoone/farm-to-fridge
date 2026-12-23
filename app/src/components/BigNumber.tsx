import { formatKg, kmDriven } from '../../../shared/emissions.ts';

export function BigNumber({ kg, notIncluded = 0 }: { kg: number; notIncluded?: number }) {
  return (
    <>
      <div className="num">
        <b>{formatKg(kg)}</b>
        <span>about<br />kg CO2e</span>
      </div>
      <p className="sub">
        Like driving {kmDriven(kg)} km in a gas car
        {notIncluded > 0 && <><br />{notIncluded} {notIncluded === 1 ? 'item' : 'items'} not included</>}
      </p>
    </>
  );
}
