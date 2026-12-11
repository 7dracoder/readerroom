const count = (list, v) => list.filter((r) => r.verdict === v).length;

export default function WallTally({ reactions }) {
  const themes = {};
  for (const r of reactions) if (r.verdict !== "BUY") themes[r.theme] = (themes[r.theme] ?? 0) + 1;
  const sorted = Object.entries(themes).sort((a, b) => b[1] - a[1]);
  const buy = count(reactions, "BUY");
  return (
    <section className="flex flex-wrap items-end justify-between gap-6 border-y border-foreground py-4">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Complaints by theme</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {sorted.length === 0 && <span className="text-sm text-muted-foreground">None yet</span>}
          {sorted.map(([name, n]) => (
            <span key={name} className="border border-foreground bg-card px-3 py-1 font-mono text-sm">{name} ({n})</span>
          ))}
        </div>
      </div>
      <div className="flex items-end gap-6 font-mono">
        <p><span className="text-3xl font-bold text-emerald-700">{buy}</span> <span className="text-xs">BUY</span></p>
        <p><span className="text-3xl font-bold text-red-600">{count(reactions, "SCROLL")}</span> <span className="text-xs">SCROLL</span></p>
        <p><span className="text-3xl font-bold text-red-800">{count(reactions, "ROAST")}</span> <span className="text-xs">ROAST</span></p>
        <p className="text-right">
          <span className="block text-5xl font-bold leading-none">{reactions.length ? Math.round((buy / reactions.length) * 100) : 0}%</span>
          <span className="text-xs text-muted-foreground">would buy</span>
        </p>
      </div>
    </section>
  );
}