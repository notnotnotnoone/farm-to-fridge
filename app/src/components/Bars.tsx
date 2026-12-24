export function Bars({ rows }: { rows: { name: string; kg: number; me?: boolean }[] }) {
  const most = Math.max(...rows.map((r) => r.kg));
  return (
    <div className="bars">
      {rows.map((r, i) => (
        <div key={r.name} className={r.me ? 'br me' : 'br'} style={{ '--w': (r.kg / most).toFixed(3), '--i': i } as React.CSSProperties}>
          <span>{r.name}</span>
          <i>{r.kg.toFixed(1)}</i>
        </div>
      ))}
    </div>
  );
}
