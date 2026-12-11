import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { base44 } from "@/api/base44Client";
import RejectedLog from "@/components/RejectedLog";
import { rows } from "@/lib/rows";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({ meta: [{ title: "Earnings · ReaderRoom" }] }),
  component: DashboardPage,
});

const money = (n) => `$${Math.round(n ?? 0).toLocaleString("en-US")}`;

function DashboardPage() {
  const [data, setData] = useState(null);
  useEffect(() => {
    const E = base44.entities;
    Promise.all([
      E.Payout.aggregate({ groupBy: "status", sum: ["amount", "publisher_amount", "platform_amount"] }),
      E.Payout.filter({}, { sort: "-created_date", limit: 20 }),
      E.Ad.count({ sponsorship_booked: true }),
      E.RejectedEvent.filter({}, { sort: "-created_date", limit: 20 }),
    ]).then(([agg, payouts, booked, rejected]) => {
      const sum = (k) => (agg.rows ?? []).reduce((t, r) => t + (r[k] ?? 0), 0);
      setData({ tests: sum("count"), billed: sum("sum_amount"), earned: sum("sum_publisher_amount"), fee: sum("sum_platform_amount"), booked, payouts: rows(payouts), rejected: rows(rejected) });
    });
  }, []);

  if (!data) return <p className="text-sm text-muted-foreground">Loading...</p>;
  const stats = [
    ["You earned", money(data.earned)],
    ["Billed to brands", money(data.billed)],
    ["ReaderRoom fee", money(data.fee)],
    ["Tests sold", data.tests],
    ["Sponsorships booked", data.booked],
  ];
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-bold">Earnings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Amounts owed for completed tests. No payment is collected in the app.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map(([label, value], i) => (
          <div key={label} className={`border border-foreground p-4 ${i === 0 ? "bg-primary text-primary-foreground" : "bg-card"}`}>
            <p className="text-xs uppercase tracking-widest opacity-70">{label}</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <section>
        <h2 className="font-heading text-xl font-bold">Tests</h2>
        {data.payouts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No tests sold yet.</p>
        ) : (
          <ul className="mt-2">
            {data.payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-3 border-t border-border py-3 text-sm">
                <span><span className="font-semibold">{p.brand_name}</span> · {p.ad_headline}</span>
                <span className="font-mono">{money(p.amount)} test · you keep {money(p.publisher_amount)} · {p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <RejectedLog events={data.rejected} title="Rules log" />
    </div>
  );
}