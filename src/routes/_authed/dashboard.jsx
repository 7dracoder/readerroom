import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import FirewallLog from "@/components/editor/FirewallLog";
import ResetDemoButton from "@/components/editor/ResetDemoButton";
import { resetDemo } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard · ReaderBloc" }] }),
  component: DashboardPage,
});

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);
const money = (n) => `$${Math.round(n ?? 0).toLocaleString("en-US")}`;
const SUMS = ["reader_savings_total", "commission_amount", "placement_fee", "platform_fee", "publisher_net"];
const STATS = [
  ["reader_savings_total", "Reader savings"],
  ["commission_amount", "Publisher commission"],
  ["placement_fee", "Placement fees"],
  ["platform_fee", "ReaderBloc fee (20%)"],
  ["publisher_net", "Publisher keeps"],
];

function DashboardPage() {
  const reset = useServerFn(resetDemo);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const E = base44.entities;
    const [agg, deals, blocs, events] = await Promise.all([
      E.Deal.aggregate({ query: {}, groupBy: "brand", sum: SUMS }),
      E.Deal.filter({}, { sort: "-created_date", limit: 20 }),
      E.Bloc.filter({}, { sort: "-created_date", limit: 20 }),
      E.FirewallEvent.filter({}, { sort: "-created_date", limit: 20 }),
    ]);
    const totals = Object.fromEntries(SUMS.map((k) => [k, (agg.rows ?? []).reduce((t, r) => t + (r[`sum_${k}`] ?? 0), 0)]));
    setData({ totals, deals: rows(deals), blocs: rows(blocs), events: rows(events) });
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onReset() {
    setBusy(true);
    try {
      await reset();
      toast.success("Sample data loaded.");
      await load();
    } catch (e) {
      toast.error(e.message || "Reset failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <p className="text-sm text-muted-foreground">Loading...</p>;
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold">Earnings and savings</h1>
          <p className="text-sm text-muted-foreground">Projected from approved deals, assuming the expected share of each bloc redeems its code.</p>
        </div>
        <ResetDemoButton onConfirm={onReset} disabled={busy} />
      </div>
      <dl className="grid grid-cols-2 gap-px border border-foreground bg-foreground md:grid-cols-5">
        {STATS.map(([key, label]) => (
          <div key={key} className="bg-card p-4">
            <dt className="text-xs uppercase tracking-widest text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-mono text-3xl font-bold">{money(data.totals[key])}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h2 className="font-heading text-xl font-bold">Bloc history</h2>
        <ul className="mt-2">
          {data.blocs.map((b) => {
            const d = data.deals.find((x) => x.bloc_id === b.id);
            return (
              <li key={b.id} className="border-t border-border py-3 text-sm">
                <p className="font-semibold">{b.title} <span className="ml-2 font-mono text-xs font-normal uppercase text-muted-foreground">{b.status}</span></p>
                <p className="text-muted-foreground">
                  {b.demand_count} readers
                  {d && ` · ${d.brand} won at ${d.discount_percent}% off · code ${d.code} · ${d.projected_buyers} projected buyers · approved by ${d.approved_by}`}
                </p>
              </li>
            );
          })}
          {data.blocs.length === 0 && <li className="text-sm text-muted-foreground">No blocs yet.</li>}
        </ul>
      </section>
      <FirewallLog events={data.events} />
    </div>
  );
}