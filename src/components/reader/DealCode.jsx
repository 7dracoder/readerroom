export default function DealCode({ bloc }) {
  return (
    <section className="border-2 border-foreground bg-card p-6">
      <p className="text-xs uppercase tracking-widest text-emerald-700">Your bloc won a deal</p>
      <h2 className="mt-2 font-heading text-2xl font-bold">
        {bloc.deal_product} for ${bloc.deal_price}
        <span className="ml-2 font-mono text-base font-normal text-muted-foreground line-through">${bloc.deal_list_price}</span>
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm">
        {(bloc.deal_perks ?? []).map((p) => (
          <li key={p} className="border border-foreground px-2 py-0.5">{p}</li>
        ))}
        {bloc.deal_warranty_months > 0 && <li className="border border-foreground px-2 py-0.5">{bloc.deal_warranty_months} month warranty</li>}
      </ul>
      <p className="mt-5 text-xs uppercase tracking-widest text-muted-foreground">Exclusive reader code</p>
      <p className="mt-1 select-all bg-foreground px-4 py-3 text-center font-mono text-3xl font-bold tracking-widest text-background">
        {bloc.deal_code}
      </p>
      <p className="mt-4 text-sm text-muted-foreground">{bloc.disclosure}</p>
    </section>
  );
}