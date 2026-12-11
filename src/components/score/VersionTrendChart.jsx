import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const SERIES = [
  { key: "buy", label: "Would buy", color: "#059669", cls: "bg-emerald-600" },
  { key: "scroll", label: "Scroll past", color: "#ef4444", cls: "bg-red-500" },
  { key: "roast", label: "Roast", color: "#b91c1c", cls: "bg-red-700" },
];

function TrendTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const pct = d.total ? Math.round((d.buy / d.total) * 100) : 0;
  return (
    <div className="border border-foreground bg-card p-3 text-xs shadow-sm">
      <p className="font-semibold">{label}</p>
      <p className="mt-1 font-mono">{pct}% would buy · {d.buy} of {d.total}</p>
      <p className="text-muted-foreground">{d.scroll} scroll · {d.roast} roast</p>
    </div>
  );
}

// Each run is one bar, oldest first, split into the verdicts the crowd gave.
export default function VersionTrendChart({ runs }) {
  if (!runs?.length) return null;
  const data = [...runs]
    .sort((a, b) => new Date(a.created_date) - new Date(b.created_date))
    .map((r) => ({
      label: `${r.kind === "rewrite" ? "Rewrite" : "Original"} · ${format(new Date(r.created_date), "MMM d, h:mm a")}`,
      buy: r.buy_count ?? 0,
      scroll: r.scroll_count ?? 0,
      roast: r.roast_count ?? 0,
      total: r.total ?? 0,
    }));

  return (
    <section className="border border-foreground bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-xl font-bold">Every run, in order</h2>
        <div className="flex flex-wrap gap-4 text-xs">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 ${s.cls}`} />
              {s.label}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={30} />
            <Tooltip content={<TrendTip />} cursor={{ fill: "hsl(var(--muted))" }} />
            <Bar dataKey="buy" stackId="v" fill={SERIES[0].color} />
            <Bar dataKey="scroll" stackId="v" fill={SERIES[1].color} />
            <Bar dataKey="roast" stackId="v" fill={SERIES[2].color} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}