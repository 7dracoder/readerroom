const RULE = {
  low_rating: "Poorly rated product",
  unreviewed: "Never reviewed",
  commission_cap: "Commission above cap",
  stale_quote: "Re-quote required",
};

export default function FirewallLog({ events }) {
  return (
    <section>
      <h2 className="font-heading text-xl font-bold">Firewall log</h2>
      {events.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nothing blocked yet.</p>
      ) : (
        <ul className="mt-2">
          {events.map((e) => (
            <li key={e.id} className="border-t border-border py-3 text-sm">
              <p>
                <span className={`mr-2 px-1.5 py-0.5 text-xs font-bold uppercase ${e.rule === "stale_quote" ? "bg-amber-200" : "bg-red-600 text-white"}`}>
                  {RULE[e.rule]}
                </span>
                <span className="font-semibold">{e.brand}</span> · {e.product_name}
              </p>
              <p className="mt-1 text-muted-foreground">{e.detail}</p>
              {e.review_quote && <p className="mt-1 font-heading italic">Our review: "{e.review_quote}"</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}