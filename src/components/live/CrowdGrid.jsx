import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import { VERDICT, initials } from "./style";

function PersonaCard({ p, reaction, live, benched }) {
  const v = reaction && VERDICT[reaction.verdict];
  return (
    <div className={`relative h-44 [perspective:800px] ${benched ? "opacity-30" : ""}`}>
      {reaction ? (
        <motion.div
          key="back"
          initial={{ rotateY: 90, scale: 1 }}
          animate={{ rotateY: 0, scale: [1, 1.06, 1] }}
          transition={{ duration: 0.45 }}
          className={`flex h-full flex-col rounded-xl p-3 text-white shadow-lg ${v.bg}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <span className="truncate text-sm font-bold">{p.name}</span>
            <span className="flex items-center gap-1 rounded bg-black/25 px-1.5 font-mono text-xs font-black">
              {reaction.verdict === "ROAST" && <Flame className="h-3.5 w-3.5" />}
              {reaction.verdict}
            </span>
          </div>
          <p className="mt-2 line-clamp-4 flex-1 text-sm font-medium leading-snug">"{reaction.quote}"</p>
          <p className="font-mono text-[11px] opacity-80">comment#{reaction.comment_ref}</p>
        </motion.div>
      ) : (
        <div className={`flex h-full flex-col rounded-xl border border-neutral-200 bg-neutral-50 p-3 ${live && !benched ? "animate-pulse" : ""}`}>
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 font-bold">{initials(p.name)}</span>
            <div className="min-w-0">
              <p className="truncate font-bold">{p.name}</p>
              <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${p.half === "holdout" ? "bg-purple-100 text-purple-700" : "bg-sky-100 text-sky-700"}`}>
                {p.half === "holdout" ? "JURY" : "TRAIN"}
              </span>
            </div>
          </div>
          <p className="mt-2 line-clamp-3 text-sm text-neutral-500">{p.situation}</p>
          <p className="mt-auto text-xs text-neutral-400">{benched ? "trained the rewrite, not voting" : live ? "reading..." : "waiting"}</p>
        </div>
      )}
    </div>
  );
}

// 4 columns = 4 reader groups. Every reader is on screen before the run; cards flip as verdicts land.
export default function CrowdGrid({ segments, personas, reactions, live, rewriteRun }) {
  const byPersona = Object.fromEntries(reactions.map((r) => [r.persona_id, r]));
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">The crowd</h2>
        <span className="text-xs text-neutral-500">{personas.length} readers, each built from real reader comments</span>
      </header>
      {personas.length === 0 ? (
        <p className="py-16 text-center text-sm text-neutral-400">No crowd yet. Build the reader crowd first.</p>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, segments.length)}, minmax(0, 1fr))` }}>
          {segments.map((s) => (
            <div key={s.id} className="space-y-3">
              <p className="truncate text-center text-xs font-bold uppercase tracking-widest text-neutral-500">{s.name}</p>
              {personas
                .filter((p) => p.segment_id === s.id)
                .map((p) => (
                  <PersonaCard key={p.id} p={p} reaction={byPersona[p.id]} live={live} benched={rewriteRun && p.half !== "holdout"} />
                ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
