import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import useCountUp from "./useCountUp";

const rate = (run) => (run?.holdout_total ? Math.round((run.holdout_buy / run.holdout_total) * 100) : 0);

function Panel({ label, run, value, highlight }) {
  return (
    <div className={`flex-1 rounded-xl border p-5 ${highlight ? "border-[#22c55e]/60 bg-[#22c55e]/10" : "border-white/10 bg-black/40"}`}>
      <p className="text-xs uppercase tracking-widest text-white/50">{label} · jury buy rate</p>
      <p className="font-heading text-7xl font-black leading-none">{value}%</p>
      <p className="mt-2 line-clamp-2 text-sm text-white/70">{run.headline}</p>
    </div>
  );
}

// Original vs rewrite, both scored by the hold-out jury. The rewrite's number lands last.
export default function BeforeAfter({ original, rewriteRun }) {
  const a = rate(original);
  const b = rate(rewriteRun);
  const shownA = useCountUp(a, 900);
  const shownB = useCountUp(b, 900, 600);
  const delta = b - a;
  return (
    <section className="flex flex-col items-stretch gap-4 md:flex-row md:items-center">
      <Panel label="Original" run={original} value={shownA} />
      <div className="flex flex-col items-center px-2">
        <ArrowRight className="h-8 w-8 text-white/60" />
        <span className={`font-mono text-2xl font-black ${delta >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}>
          {delta >= 0 ? "+" : ""}
          {delta} pts
        </span>
      </div>
      <Panel label="Rewrite" run={rewriteRun} value={shownB} highlight={delta > 0} />
      <Link to="/scoreboard" className="self-center whitespace-nowrap text-sm text-sky-300 underline">
        Full scoreboard -&gt;
      </Link>
    </section>
  );
}
