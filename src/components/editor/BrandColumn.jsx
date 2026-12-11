import { AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import BidCard from "@/components/editor/BidCard";

export default function BrandColumn({ brand, review, bids, bidding, canAct, onPriceChange }) {
  return (
    <section className="space-y-3">
      <header className="border-b-2 border-foreground pb-2">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Brand Agent {brand.key}</p>
        <h3 className="font-heading text-xl font-bold">{brand.name}</h3>
        <p className="text-sm">{brand.product_name}</p>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {review ? `Our rating ${review.rating}/5 · list $${review.list_price}` : "Not reviewed by us"}
        </p>
        {canAct && (
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onPriceChange}>
            Simulate a price change
          </Button>
        )}
      </header>
      {bidding && (
        <p className="flex items-center gap-2 border border-dashed border-foreground/40 p-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {brand.name}'s agent is writing a bid
        </p>
      )}
      <AnimatePresence initial={false}>
        {bids.map((b) => <BidCard key={b.id} bid={b} />)}
      </AnimatePresence>
      {!bidding && bids.length === 0 && <p className="text-sm text-muted-foreground">No bid yet.</p>}
    </section>
  );
}