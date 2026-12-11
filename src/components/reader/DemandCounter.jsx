import { motion } from "framer-motion";

const STATUS_LINE = {
  negotiating: "Brands are bidding for this bloc right now.",
  closed: "Deal closed. Your code is below.",
  individual: "Not enough demand for a bloc this time. Our reviewed picks are below at regular price.",
};

export default function DemandCounter({ bloc }) {
  const count = bloc.demand_count ?? 0;
  const missing = Math.max(0, bloc.demand_threshold - count);
  const pct = Math.min(100, Math.round((count / bloc.demand_threshold) * 100));
  const line =
    STATUS_LINE[bloc.status] ??
    (missing > 0
      ? `${missing} more readers and the bloc opens negotiations with brands.`
      : "The bloc is big enough. Negotiations open soon.");

  return (
    <section className="border-b border-foreground pb-8">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{bloc.title}</p>
      <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-1">
        <motion.span
          key={count}
          initial={{ y: 10, opacity: 0.4 }}
          animate={{ y: 0, opacity: 1 }}
          className="font-mono text-7xl font-bold leading-none tabular-nums sm:text-9xl"
        >
          {count}
        </motion.span>
        <h1 className="max-w-md font-heading text-2xl leading-tight sm:text-4xl">
          readers want {bloc.category} this month
        </h1>
      </div>
      <div className="mt-6 h-3 w-full border border-foreground bg-card">
        <motion.div className="h-full bg-foreground" animate={{ width: `${pct}%` }} initial={false} />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
        <span>{line}</span>
        <span className="font-mono text-muted-foreground">
          {count} / {bloc.demand_threshold} to negotiate
        </span>
      </div>
    </section>
  );
}