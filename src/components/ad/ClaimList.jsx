import { AlertTriangle, Check } from "lucide-react";

export default function ClaimList({ claims }) {
  if (!claims.length) return <p className="text-sm text-muted-foreground">The checker found no factual claims in this ad.</p>;
  return (
    <ul className="space-y-2">
      {claims.map((c) =>
        c.status === "supported" ? (
          <li key={c.id} className="border border-border bg-card p-3 text-sm">
            <p className="flex items-start gap-2 font-semibold"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {c.text}</p>
            <p className="mt-1 pl-6 font-heading italic text-muted-foreground">Product page: "{c.evidence}"</p>
          </li>
        ) : (
          <li key={c.id} className="border-2 border-yellow-500 bg-yellow-100 p-3 text-sm">
            <p className="flex items-start gap-2 font-semibold"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {c.text}</p>
            <p className="mt-1 pl-6">Flagged: the product page doesn't say this.</p>
          </li>
        ),
      )}
    </ul>
  );
}