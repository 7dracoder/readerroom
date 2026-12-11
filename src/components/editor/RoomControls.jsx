import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

function Act({ busy, id, children, ...props }) {
  return (
    <Button disabled={!!busy} {...props}>
      {busy === id && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}

export default function RoomControls({ bloc, busy, actions }) {
  const short = bloc.demand_count < bloc.demand_threshold;
  if (bloc.status === "pooling") {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <Act busy={busy} id="readers" variant="outline" onClick={actions.readers}>Run the Reader Agent (25 requests)</Act>
          <Act busy={busy} id="open" onClick={actions.open}>Open the negotiation room</Act>
          {short && <Act busy={busy} id="individual" variant="ghost" onClick={actions.individual}>Offer individual deals instead</Act>}
        </div>
        {short && (
          <p className="text-sm text-muted-foreground">
            Not enough demand yet: {bloc.demand_threshold - bloc.demand_count} more readers needed. The bloc waits, or falls back to individual deals.
          </p>
        )}
      </div>
    );
  }
  if (bloc.status === "negotiating") {
    return (
      <div className="flex flex-wrap gap-3">
        <Act busy={busy} id="bids" onClick={actions.bids}>Call for bids</Act>
        <Button asChild variant="outline"><Link to="/approve">Approve a deal</Link></Button>
      </div>
    );
  }
  if (bloc.status === "closed") {
    return <Button asChild variant="outline"><Link to="/dashboard">See the dashboard</Link></Button>;
  }
  return <p className="text-sm">This bloc fell back to individual deals. Readers see the reviewed picks at regular price.</p>;
}