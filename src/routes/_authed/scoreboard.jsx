import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import ClaimList from "@/components/ad/ClaimList";
import ScorePanel from "@/components/score/ScorePanel";
import VersionTrendChart from "@/components/score/VersionTrendChart";
import useAdState from "@/hooks/useAdState";
import { call } from "@/lib/call";
import { rows } from "@/lib/rows";
import { approveReport, bookSponsorship } from "@/lib/run-fns";

export const Route = createFileRoute("/_authed/scoreboard")({
  head: () => ({ meta: [{ title: "Scoreboard · ReaderRoom" }] }),
  component: ScoreboardPage,
});

function ScoreboardPage() {
  const { loading, ad, original, rewrite, rewriteRun, reload } = useAdState();
  const approve = useServerFn(approveReport);
  const book = useServerFn(bookSponsorship);
  const [extra, setExtra] = useState({ claims: [], themes: [], runs: [] });
  const [busy, setBusy] = useState(false);
  const rewriteId = rewrite?.id;
  const originalId = original?.id;
  const adId = ad?.id;

  useEffect(() => {
    if (!rewriteId || !originalId) return;
    const E = base44.entities;
    Promise.all([
      E.Claim.filter({ rewrite_id: rewriteId }, { limit: 20 }),
      E.Theme.filter({ run_id: originalId }, { sort: "-count", limit: 10 }),
    ]).then(([c, t]) => setExtra((x) => ({ ...x, claims: rows(c), themes: rows(t) })));
  }, [rewriteId, originalId]);

  useEffect(() => {
    if (!adId) return;
    base44.entities.Run.filter({ ad_id: adId, status: { $ne: "failed" } }, { sort: "created_date", limit: 30 })
      .then((r) => setExtra((x) => ({ ...x, runs: rows(r) })));
  }, [adId]);

  async function act(fn, ok) {
    setBusy(true);
    await call(fn, ok);
    await reload();
    setBusy(false);
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (original?.status !== "complete" || rewriteRun?.status !== "complete")
    return <p className="border border-foreground bg-card p-6">No scoreboard yet. Test an ad and score its rewrite on <Link to="/" className="underline">the Gauntlet</Link> first.</p>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">{ad.brand_name} · before and after</p>
        <h1 className="font-heading text-3xl font-bold">Scored by the half of the crowd the rewriter never saw</h1>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <ScorePanel label="Before" headline={original.headline} body={original.body} buy={original.holdout_buy} total={original.holdout_total} />
        <ScorePanel label="After" headline={rewriteRun.headline} body={rewriteRun.body} buy={rewriteRun.holdout_buy} total={rewriteRun.holdout_total} highlight />
      </div>
      <VersionTrendChart runs={extra.runs} />
      <p className="text-sm text-muted-foreground">
        Whole crowd on the original: {original.buy_count} of {original.total} would buy. The rewriter learned from {rewrite.trained_on} complaints, all from the training half.
        {extra.themes.length > 0 && ` Top complaints: ${extra.themes.map((t) => `${t.name} (${t.count})`).join(", ")}.`}
      </p>
      <section>
        <h2 className="mb-2 font-heading text-xl font-bold">Claims in the rewrite</h2>
        <ClaimList claims={extra.claims} />
      </section>
      <section className="flex flex-wrap items-center gap-3 border-t border-foreground pt-5">
        {ad.report_approved_by ? (
          <p className="text-sm">Report approved by {ad.report_approved_by}.</p>
        ) : (
          <Button disabled={busy} onClick={() => act(() => approve({ data: { ad_id: ad.id } }), "Report approved.")}>Approve the final report</Button>
        )}
        {ad.sponsorship_booked ? (
          <p className="bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">Sponsorship booked</p>
        ) : (
          <Button disabled={busy || !ad.report_approved_by} onClick={() => act(() => book({ data: { ad_id: ad.id } }), "Sponsorship booked.")}>Book this sponsorship</Button>
        )}
      </section>
    </div>
  );
}