import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import useRoom from "@/hooks/useRoom";
import DealCode from "@/components/reader/DealCode";
import { approveDeal } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/approve")({
  head: () => ({ meta: [{ title: "Approve a deal · ReaderBloc" }] }),
  component: ApprovePage,
});

function ApprovePage() {
  const room = useRoom();
  const approve = useServerFn(approveDeal);
  const [busy, setBusy] = useState("");

  async function onApprove(bid) {
    setBusy(bid.id);
    try {
      const res = await approve({ data: { bid_id: bid.id } });
      if (res.error) toast.error(res.error);
      else toast.success(`Deal approved. Reader code ${res.deal.code}`);
    } catch (e) {
      toast.error(e.message || "Could not approve the deal.");
    } finally {
      setBusy("");
      room.reload();
    }
  }

  if (room.loading) return <p className="text-sm text-muted-foreground">Loading...</p>;
  const { bloc, bids } = room;
  if (bloc?.status === "closed") {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="font-heading text-2xl font-bold">Deal approved</h1>
        <DealCode bloc={bloc} />
        <Button asChild variant="outline" className="w-full"><Link to="/dashboard">See earnings</Link></Button>
      </div>
    );
  }
  if (bloc?.status !== "negotiating") {
    return <p className="mx-auto max-w-md border border-foreground bg-card p-6">Nothing to approve yet. Open the negotiation room first.</p>;
  }

  const valid = bids.filter((b) => b.status === "valid").sort((a, b) => b.reader_value - a.reader_value);
  const blocked = bids.filter((b) => b.status === "rejected" || b.status === "requote_required");
  return (
    <div className="mx-auto max-w-md space-y-5">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Human sign-off</p>
        <h1 className="font-heading text-2xl font-bold">{bloc.title}</h1>
        <p className="text-sm text-muted-foreground">{bloc.demand_count} readers. Offers are ranked by value to readers only.</p>
      </div>
      {valid.length === 0 && <p className="border border-foreground bg-card p-4 text-sm">No valid bids yet. Call for bids in the room.</p>}
      {valid.map((b, i) => (
        <article key={b.id} className="border-2 border-foreground bg-card p-4">
          {i === 0 && <p className="mb-1 text-xs font-bold uppercase tracking-widest text-emerald-700">Best for readers</p>}
          <h2 className="font-heading text-xl font-bold">{b.product_name}</h2>
          <p className="font-mono text-3xl font-bold">
            ${Math.round(b.list_price * (1 - b.discount_percent / 100))}
            <span className="ml-2 text-sm font-normal text-muted-foreground line-through">${b.list_price}</span>
            <span className="ml-2 text-sm font-normal">{b.discount_percent}% off</span>
          </p>
          <p className="mt-2 text-sm">{[...(b.perks ?? []).map((p) => `Free ${p}`), `${b.warranty_months} month warranty`].join(" · ")}</p>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            Reader value ${b.reader_value} · commission {b.commission_percent}% · placement ${b.placement_fee}
          </p>
          <Button className="mt-4 h-12 w-full text-base" disabled={!!busy} onClick={() => onApprove(b)}>
            {busy === b.id ? "Approving..." : "Approve this deal"}
          </Button>
        </article>
      ))}
      {blocked.length > 0 && (
        <section>
          <h2 className="text-xs uppercase tracking-widest text-muted-foreground">Blocked, cannot be approved</h2>
          {blocked.map((b) => (
            <p key={b.id} className="mt-2 border-l-4 border-red-600 bg-red-50 p-3 text-sm">
              <span className="font-semibold">{b.brand}:</span> {b.rejection_reason}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}