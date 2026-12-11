const STYLE = {
  BUY: { card: "border-emerald-600 bg-emerald-50", tag: "bg-emerald-600" },
  SCROLL: { card: "border-red-500 bg-red-50", tag: "bg-red-500" },
  ROAST: { card: "border-red-700 bg-red-100", tag: "bg-red-700" },
};

export default function ReactionCard({ reaction, children }) {
  const s = STYLE[reaction.verdict];
  return (
    <article className={`border-2 p-4 ${s.card}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">
          {reaction.persona_name}
          <span className="ml-2 text-xs font-normal text-muted-foreground">{reaction.segment_name}</span>
        </p>
        <span className={`px-2 py-0.5 font-mono text-xs font-bold text-white ${s.tag}`}>{reaction.verdict}</span>
      </div>
      <p className="mt-2 font-heading text-lg italic leading-snug">"{reaction.quote}"</p>
      <p className="mt-3 border-t border-foreground/20 pt-2 text-xs">
        <span className="font-mono font-bold">comment#{reaction.comment_ref}</span>
        <span className="ml-1 text-muted-foreground">Real reader: "{reaction.comment_text}"</span>
      </p>
      {children}
    </article>
  );
}