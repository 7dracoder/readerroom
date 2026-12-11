import { ChevronDown } from "lucide-react";

const CHIPS = [
  { verdict: "BUY", icon: "🛒", label: "buy", className: "bg-emerald-50 text-emerald-700" },
  { verdict: "SCROLL", icon: "😴", label: "scroll", className: "bg-amber-50 text-amber-700" },
  { verdict: "ROAST", icon: "🔥", label: "roast", className: "bg-red-50 text-red-700" },
];

// Opens and closes the room: the ad, the crowd, the feed and the results.
export default function RoomToggle({ open, onToggle, reactions }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="group flex w-full flex-wrap items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-left transition-colors hover:bg-primary/10"
    >
      <span className="text-xl transition-transform group-hover:rotate-12 group-hover:scale-125">{open ? "🙈" : "👀"}</span>
      <span className="font-semibold">{open ? "Hide the room" : "Peek inside the room"}</span>
      <span className="text-sm text-muted-foreground">the ad, the crowd, the chatter and the score</span>
      <span className="ml-auto flex flex-wrap items-center gap-2">
        {reactions.length > 0 &&
          CHIPS.map((c) => (
            <span key={c.verdict} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.className}`}>
              {c.icon} {reactions.filter((r) => r.verdict === c.verdict).length} {c.label}
            </span>
          ))}
        <ChevronDown className={`h-5 w-5 text-primary transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </span>
    </button>
  );
}