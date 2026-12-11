import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BRANDS } from "@/lib/brands";
import useRoom from "@/hooks/useRoom";
import RoomControls from "@/components/editor/RoomControls";
import BrandColumn from "@/components/editor/BrandColumn";
import FirewallLog from "@/components/editor/FirewallLog";
import {
  brandBid, generateReaderRequests, offerIndividualDeals, openRoom, resetDemo, simulatePriceChange, submitRequest,
} from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/room")({
  head: () => ({ meta: [{ title: "Negotiation room · ReaderBloc" }] }),
  component: RoomPage,
});

function RoomPage() {
  const room = useRoom();
  const [busy, setBusy] = useState("");
  const fns = {
    gen: useServerFn(generateReaderRequests), submit: useServerFn(submitRequest), open: useServerFn(openRoom),
    individual: useServerFn(offerIndividualDeals), bid: useServerFn(brandBid), price: useServerFn(simulatePriceChange), reset: useServerFn(resetDemo),
  };

  async function run(id, fn) {
    setBusy(id);
    try {
      const res = await fn();
      if (res?.error) toast.error(res.error);
    } catch (e) {
      toast.error(e.message || "Something went wrong.");
    } finally {
      setBusy("");
      room.reload();
    }
  }

  const actions = {
    readers: () => run("readers", async () => {
      const res = await fns.gen();
      if (res.error) return res;
      for (const r of res.requests) {
        const s = await fns.submit({ data: { ...r, source: "reader_agent" } });
        if (s.error) return s;
        room.patchBloc({ demand_count: s.demand_count });
      }
    }),
    open: () => run("open", () => fns.open()),
    individual: () => run("individual", () => fns.individual()),
    bids: () => run("bids", async () => {
      const results = await Promise.all(BRANDS.map((b) => fns.bid({ data: { brand_key: b.key } })));
      return results.find((r) => r.error);
    }),
  };

  if (room.loading) return <p className="text-sm text-muted-foreground">Loading the room...</p>;
  if (!room.bloc) {
    return (
      <div className="border border-foreground bg-card p-6">
        <h1 className="font-heading text-2xl font-bold">No bloc yet</h1>
        <p className="mt-1 text-sm text-muted-foreground">Load the sample publication, its three reviews and 187 reader requests to run the demo.</p>
        <Button className="mt-4" disabled={!!busy} onClick={() => run("seed", () => fns.reset())}>Load sample data</Button>
      </div>
    );
  }

  const { bloc, publication } = room;
  const open = bloc.status === "negotiating" || bloc.status === "closed";
  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-6 border-b border-foreground pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">{publication.name} · {bloc.status}</p>
          <h1 className="font-heading text-3xl font-bold">{bloc.title}</h1>
          <div className="mt-4"><RoomControls bloc={bloc} busy={busy} actions={actions} /></div>
        </div>
        <div className="text-right">
          <p className="font-mono text-7xl font-bold leading-none tabular-nums">{bloc.demand_count}</p>
          <p className="font-mono text-xs text-muted-foreground">readers in the bloc · {bloc.demand_threshold} needed</p>
        </div>
      </section>

      {open && (
        <>
          <blockquote className="border-l-4 border-foreground bg-card p-4">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Editor Agent</p>
            <p className="mt-1 font-heading text-lg">
              {bloc.demand_count} qualified buyers, {bloc.window_days} days. What's your best offer? Compete on price and perks. Ranking is
              not for sale: only products we rated {publication.rating_threshold}/5 or higher can win, and commission is capped at {publication.commission_cap_percent}%.
            </p>
          </blockquote>
          <div className="grid gap-6 md:grid-cols-3">
            {BRANDS.map((b) => (
              <BrandColumn
                key={b.key}
                brand={b}
                review={room.reviews.find((r) => r.product_name === b.product_name)}
                bids={room.bids.filter((x) => x.brand_key === b.key).sort((x, y) => y.round - x.round)}
                bidding={busy === "bids"}
                canAct={bloc.status === "negotiating" && !busy}
                onPriceChange={() => run("price", () => fns.price({ data: { brand_key: b.key } }))}
              />
            ))}
          </div>
          <FirewallLog events={room.events} />
        </>
      )}
      <p className="border-t border-border pt-4 text-xs text-muted-foreground">
        Disclosure: the brand agents are AI stand-ins working from sample product data, not the brands themselves. The firewall runs as code on every bid and again at approval.
      </p>
    </div>
  );
}