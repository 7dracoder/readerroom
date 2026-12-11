import { motion } from "framer-motion";
import { ShieldX, RefreshCw, Trophy } from "lucide-react";

const TONE = {
  valid: "border-foreground bg-card",
  won: "border-emerald-700 bg-emerald-50",
  superseded: "border-border bg-card opacity-50",
  rejected: "border-red-600 bg-red-50",
  requote_required: "border-amber-500 bg-amber-50",
};

export default function BidCard({ bid }) {
  const rejected = bid.status === "rejected";
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: -16 }}
      animate={rejected ? { opacity: 1, y: 0, backgroundColor: ["#fef2f2", "#dc2626", "#fef2f2", "#dc2626", "#fef2f2"] } : { opacity: 1, y: 0 }}
      transition={{ duration: rejected ? 1.4 : 0.3 }}
      className={`border-2 p-4 ${TONE[bid.status]}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Round {bid.round}</span>
        {bid.status === "won" && <span className="flex items-center gap-1 text-xs font-bold uppercase text-emerald-700"><Trophy className="h-3.5 w-3.5" /> Approved</span>}
        {bid.status === "superseded" && <span className="text-xs uppercase text-muted-foreground">Replaced</span>}
      </div>
      <p className="mt-1 font-mono text-4xl font-bold">{bid.discount_percent}% off</p>
      <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
        {(bid.perks ?? []).map((p) => <li key={p} className="border border-foreground/40 px-1.5 py-0.5">Free {p}</li>)}
        <li className="border border-foreground/40 px-1.5 py-0.5">{bid.warranty_months} mo warranty</li>
      </ul>
      <p className="mt-3 font-heading text-sm italic">"{bid.message}"</p>
      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-foreground/20 pt-2 font-mono text-xs">
        <div><dt className="text-muted-foreground">Reader value</dt><dd className="font-bold">${bid.reader_value}</dd></div>
        <div><dt className="text-muted-foreground">Commission</dt><dd className={rejected ? "font-bold text-red-700" : ""}>{bid.commission_percent}%</dd></div>
        <div><dt className="text-muted-foreground">Placement</dt><dd>${bid.placement_fee}</dd></div>
      </dl>
      {rejected && (
        <div className="mt-3 border-t-2 border-red-600 pt-3">
          <p className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-red-700"><ShieldX className="h-4 w-4" /> Rejected by the firewall</p>
          <p className="mt-1 text-sm">{bid.rejection_reason}</p>
          {bid.review_quote && <blockquote className="mt-2 border-l-4 border-red-600 pl-3 font-heading text-lg italic">"{bid.review_quote}"</blockquote>}
        </div>
      )}
      {bid.status === "requote_required" && (
        <p className="mt-3 flex items-start gap-1.5 border-t border-amber-500 pt-3 text-sm"><RefreshCw className="mt-0.5 h-4 w-4 shrink-0" /> {bid.rejection_reason}</p>
      )}
    </motion.article>
  );
}