import { useEffect, useRef, useState } from "react";
import { Flame, ShieldAlert, Sparkles, Terminal } from "lucide-react";
import { RULE_LABEL } from "@/lib/room-protocol";
import { SEGMENT_COLORS, VERDICT, initials } from "./style";

function Avatar({ className, children }) {
  return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${className}`}>{children}</span>;
}

function ReactionBubble({ r, color }) {
  const [open, setOpen] = useState(false);
  const v = VERDICT[r.verdict];
  return (
    <div className="flex gap-3">
      <Avatar className={color}>{initials(r.segment_name)}</Avatar>
      <div className="min-w-0 flex-1 rounded-lg rounded-tl-none bg-neutral-50 p-3">
        <p className="text-xs text-neutral-500">Crowd agent · {r.segment_name}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2">
          <span className="font-bold">{r.persona_name}</span>
          <span className={`flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold text-white ${v.bg}`}>
            {r.verdict === "ROAST" && <Flame className="h-3 w-3" />}
            {v.label}
          </span>
        </p>
        <p className="mt-1 text-[15px] italic leading-snug">"{r.quote}"</p>
        <button type="button" onClick={() => setOpen(!open)} className="mt-1 font-mono text-xs text-sky-700 hover:underline">
          cites comment#{r.comment_ref}
        </button>
        {open && <p className="mt-1 border-l-2 border-sky-300 pl-2 text-xs text-neutral-600">Real reader: "{r.comment_text}"</p>}
      </div>
    </div>
  );
}

function RejectBubble({ e }) {
  return (
    <div className="flex gap-3" data-firewall>
      <Avatar className="bg-red-600">
        <ShieldAlert className="h-4 w-4" />
      </Avatar>
      <div className="min-w-0 flex-1 rounded-lg rounded-tl-none border border-red-200 bg-red-50 p-3">
        <p className="text-xs text-red-600">Guardian · {RULE_LABEL[e.rule] ?? e.rule}</p>
        <p className="mt-1 text-sm">{e.detail}</p>
        {e.raw && <p className="mt-1 break-words font-mono text-xs text-neutral-400 line-through">{e.raw}</p>}
      </div>
    </div>
  );
}

function SystemLine({ e }) {
  if (e.kind === "creative")
    return (
      <div className="flex gap-3">
        <Avatar className="bg-[#a855f7]">
          <Sparkles className="h-4 w-4" />
        </Avatar>
        <div className="min-w-0 flex-1 rounded-lg rounded-tl-none border border-[#a855f7]/60 bg-[#a855f7]/10 p-3">
          <p className="text-xs text-purple-700">Creative Agent</p>
          <p className="mt-1 font-bold">{e.text}</p>
          {e.sub && <p className="mt-1 text-xs text-neutral-500">{e.sub}</p>}
        </div>
      </div>
    );
  return (
    <p className="flex items-center justify-center gap-2 py-1 text-center font-mono text-xs text-neutral-500">
      <Terminal className="h-3 w-3" />
      {e.text}
    </p>
  );
}

function Typing({ label, color }) {
  return (
    <div className="flex items-center gap-3 opacity-80">
      <Avatar className={color}>{initials(label)}</Avatar>
      <div className="flex items-center gap-1 rounded-lg bg-neutral-50 px-3 py-2">
        <span className="text-xs text-neutral-500">{label}</span>
        {[0, 1, 2].map((i) => (
          <span key={i} className="ml-1 h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-400" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
    </div>
  );
}

// The room transcript: crowd agents' verdicts, firewall rejections, Creative Agent, system lines.
export default function AgentFeed({ reactions, rejected, system, segments, live, children }) {
  const segColor = (name) => SEGMENT_COLORS[Math.max(0, segments.findIndex((s) => s.name === name)) % SEGMENT_COLORS.length];
  const items = [
    ...system.map((e) => ({ ...e, t: e.at, type: "system" })),
    ...reactions.map((r) => ({ ...r, t: r.revealedAt ?? Date.parse(r.created_date ?? 0), type: "reaction" })),
    ...rejected.map((e) => ({ ...e, t: Date.parse(e.created_date ?? 0) || Date.now(), type: "reject" })),
  ].sort((a, b) => a.t - b.t);
  const reacted = new Set(reactions.map((r) => r.segment_name));
  const waiting = live ? segments.filter((s) => !reacted.has(s.name)) : [];
  const box = useRef(null);
  useEffect(() => {
    // Scroll only inside the feed, never the page, so the page doesn't jump while agents post.
    const el = box.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [items.length, waiting.length]);

  return (
    <section className="flex h-[640px] flex-col rounded-xl border border-neutral-200 bg-white">
      <header className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
        <h2 className="text-lg font-bold">Agent Room</h2>
        <span className="text-xs text-neutral-500">{segments.length} crowd agents · guardian on</span>
      </header>
      <div ref={box} className="flex-1 space-y-3 overflow-y-auto p-4">
        {items.length === 0 && !waiting.length && <p className="pt-10 text-center text-sm text-neutral-400">The room is quiet. Start a test and the agents will talk here.</p>}
        {items.map((it) =>
          it.type === "reaction" ? (
            <ReactionBubble key={it.id} r={it} color={segColor(it.segment_name)} />
          ) : it.type === "reject" ? (
            <RejectBubble key={it.id} e={it} />
          ) : (
            <SystemLine key={it.id} e={it} />
          ),
        )}
        {waiting.map((s) => (
          <Typing key={s.id} label={`Crowd agent · ${s.name}`} color={segColor(s.name)} />
        ))}
      </div>
      {children && <div className="border-t border-neutral-200 p-3">{children}</div>}
    </section>
  );
}
