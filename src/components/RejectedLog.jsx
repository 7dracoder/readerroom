import { RULE_LABEL } from "@/lib/room-protocol";

export default function RejectedLog({ events, title = "Thrown out by the rules" }) {
  return (
    <section>
      <h2 className="font-heading text-xl font-bold">{title}</h2>
      {events.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nothing rejected yet.</p>
      ) : (
        <ul className="mt-2">
          {events.map((e) => (
            <li key={e.id} className="border-t border-border py-3 text-sm">
              <p>
                <span className="mr-2 bg-red-600 px-1.5 py-0.5 text-xs font-bold uppercase text-white">{RULE_LABEL[e.rule] ?? e.rule}</span>
                {e.detail}
              </p>
              {e.raw && <p className="mt-1 break-words font-mono text-xs text-muted-foreground line-through">{e.raw}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}