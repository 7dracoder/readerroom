export default function ScorePanel({ label, headline, body, buy, total, highlight }) {
  const pct = total ? Math.round((buy / total) * 100) : 0;
  return (
    <section className={`border-2 p-6 ${highlight ? "border-emerald-600 bg-emerald-50" : "border-foreground bg-card"}`}>
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`font-mono text-8xl font-bold leading-none tabular-nums ${highlight ? "text-emerald-700" : ""}`}>{pct}%</p>
      <p className="mt-1 font-mono text-xs text-muted-foreground">{buy} of {total} jury readers would buy</p>
      <h2 className="mt-5 font-heading text-xl font-bold leading-tight">{headline}</h2>
      <p className="mt-2 text-sm">{body}</p>
    </section>
  );
}