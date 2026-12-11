import { Check, X, HelpCircle } from "lucide-react";

function ReviewRow({ review, ok }) {
  return (
    <li className="border-t border-border py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            {ok ? <Check className="h-4 w-4 text-emerald-700" /> : <X className="h-4 w-4 text-red-700" />}
            {review.product_name}
          </p>
          <p className="mt-1 font-heading italic text-foreground/80">"{review.verdict_quote}"</p>
          <p className="mt-1 text-xs text-muted-foreground">From our review: {review.article_title}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`font-mono text-2xl font-bold ${ok ? "" : "text-red-700"}`}>{review.rating}/5</p>
          <p className="font-mono text-xs text-muted-foreground">${review.list_price}</p>
        </div>
      </div>
    </li>
  );
}

export default function Shortlist({ reviews, publication, untested }) {
  const good = reviews.filter((r) => r.rating >= publication.rating_threshold);
  const bad = reviews.filter((r) => r.rating < publication.rating_threshold);
  return (
    <section>
      <h2 className="font-heading text-xl font-bold">The Editor Agent's shortlist</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Only products we reviewed and rated {publication.rating_threshold}/5 or higher can win this bloc. Brands compete on
        price and perks, never on ranking.
      </p>
      <ul className="mt-4">
        {good.map((r) => <ReviewRow key={r.id} review={r} ok />)}
      </ul>
      {bad.length > 0 && (
        <>
          <h3 className="mt-6 text-xs uppercase tracking-widest text-muted-foreground">Reviewed, not recommended</h3>
          <ul className="mt-2">{bad.map((r) => <ReviewRow key={r.id} review={r} />)}</ul>
        </>
      )}
      {untested.length > 0 && (
        <>
          <h3 className="mt-6 text-xs uppercase tracking-widest text-muted-foreground">Readers asked about these</h3>
          <ul className="mt-2">
            {untested.map((u) => (
              <li key={u.name} className="flex items-center gap-2 border-t border-border py-3 text-sm">
                <HelpCircle className="h-4 w-4 text-muted-foreground" />
                <span className="font-semibold">{u.name}</span>
                <span className="text-muted-foreground">({u.count} requests). We haven't tested this, so it can't be recommended.</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}