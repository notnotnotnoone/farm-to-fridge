export function DemoBar({ onRestart, onLeave }: { onRestart: () => void; onLeave: () => void }) {
  return (
    <aside className="demo" aria-label="Demo">
      <span>Demo, sample food</span>
      <button onClick={onRestart}>Start over</button>
      <button onClick={onLeave}>Exit</button>
    </aside>
  );
}
