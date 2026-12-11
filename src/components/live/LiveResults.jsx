import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ShieldAlert } from "lucide-react";
import useCountUp from "./useCountUp";

function Gauge({ pct }) {
  const color = pct >= 60 ? "#22c55e" : pct >= 40 ? "#f59e0b" : "#ef4444";
  const r = 80;
  const len = Math.PI * r;
  return (
    <svg viewBox="0 0 200 110" className="w-full max-w-[240px]">
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="16" strokeLinecap="round" />
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={color} strokeWidth="16" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - pct / 100)} style={{ transition: "stroke-dashoffset 0.45s ease, stroke 0.45s" }} />
    </svg>
  );
}

export default function LiveResults({ reactions, rejectedCount, onFirewallClick }) {
  const n = (v) => reactions.filter((r) => r.verdict === v).length;
  const buy = n("BUY");
  const pct = reactions.length ? Math.round((buy / reactions.length) * 100) : 0;
  const shown = useCountUp(pct);
  const themes = {};
  for (const r of reactions) if (r.verdict !== "BUY") themes[r.theme] = (themes[r.theme] ?? 0) + 1;
  const sorted = Object.entries(themes).sort((a, b) => b[1] - a[1]);
  const max = sorted[0]?.[1] ?? 1;

  const [pulse, setPulse] = useState(false);
  const prev = useRef(rejectedCount);
  useEffect(() => {
    if (rejectedCount > prev.current) {
      setPulse(true);
      const t = setTimeout(() => setPulse(false), 1000);
      prev.current = rejectedCount;
      return () => clearTimeout(t);
    }
    prev.current = rejectedCount;
  }, [rejectedCount]);

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-center">
        <p className="text-xs uppercase tracking-widest text-white/50">Would buy</p>
        <p className="font-heading text-7xl font-black leading-none">{shown}%</p>
        <div className="flex justify-center">
          <Gauge pct={shown} />
        </div>
        <p className="text-sm text-white/70">
          {buy} of {reactions.length} would buy
        </p>
        <div className="mt-2 flex justify-center gap-4 font-mono text-sm">
          <span className="text-[#22c55e]">BUY {buy}</span>
          <span className="text-[#f87171]">SCROLL {n("SCROLL")}</span>
          <span className="text-[#ef4444]">ROAST {n("ROAST")}</span>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/40 p-4">
        <p className="text-xs uppercase tracking-widest text-white/50">Objections by theme</p>
        {sorted.length === 0 && <p className="mt-3 text-sm text-white/40">None yet</p>}
        <ul className="mt-3 space-y-2">
          {sorted.map(([name, c], i) => (
            <li key={name}>
              <div className="flex justify-between text-sm">
                <span className="font-semibold capitalize">{name}</span>
                <span className="font-mono">{c}</span>
              </div>
              <div className="mt-1 h-2.5 rounded bg-white/10">
                <motion.div className={`h-full rounded ${i < 2 ? "bg-[#ef4444]" : "bg-white/40"}`} initial={{ width: 0 }} animate={{ width: `${(c / max) * 100}%` }} transition={{ duration: 0.4 }} />
              </div>
              {i < 2 && <p className="mt-0.5 text-[11px] text-purple-300">Creative Agent will fix this</p>}
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={onFirewallClick}
        className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${pulse ? "border-red-500 bg-red-600/40" : "border-white/10 bg-black/40"}`}
      >
        <span className="flex items-center gap-2 font-bold">
          <ShieldAlert className="h-5 w-5 text-red-400" /> Firewall
        </span>
        <span className="font-mono text-2xl font-black">{rejectedCount} blocked</span>
      </button>
    </section>
  );
}
