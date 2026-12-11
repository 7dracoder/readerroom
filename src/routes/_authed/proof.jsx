import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { base44 } from "@/api/base44Client";
import PollForm from "@/components/proof/PollForm";
import { rows } from "@/lib/rows";

export const Route = createFileRoute("/_authed/proof")({
  head: () => ({ meta: [{ title: "Proof · ReaderRoom" }] }),
  component: ProofPage,
});

function ProofPage() {
  const [poll, setPoll] = useState(null);
  const load = useCallback(async () => {
    setPoll(rows(await base44.entities.Poll.filter({}, { sort: "-created_date", limit: 1 }))[0] ?? null);
  }, []);
  useEffect(() => {
    load();
    return base44.entities.Poll.subscribe(() => load());
  }, [load]);

  const votes = poll ? (poll.votes_a ?? 0) + (poll.votes_b ?? 0) : 0;
  const realPct = votes ? Math.round(((poll.votes_a ?? 0) / votes) * 100) : null;
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <PollForm onCreated={load} />
      {!poll ? (
        <p className="border border-dashed border-foreground/40 p-6 text-sm text-muted-foreground">No poll yet. The crowd's prediction and the real result will appear here side by side.</p>
      ) : (
        <section className="space-y-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Poll {poll.status}</p>
            <h1 className="font-heading text-2xl font-bold">{poll.question}</h1>
            <p className="mt-1 text-sm">Share of people choosing A: "{poll.option_a}" over B: "{poll.option_b}"</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="border-2 border-foreground bg-card p-5">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">The crowd predicted</p>
              <p className="font-mono text-7xl font-bold leading-none tabular-nums">{poll.crowd_percent_a}%</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">{poll.crowd_size} AI readers</p>
            </div>
            <div className="border-2 border-primary bg-card p-5">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Real people said</p>
              <p className="font-mono text-7xl font-bold leading-none tabular-nums text-primary">{realPct === null ? "–" : `${realPct}%`}</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">{votes} votes so far</p>
            </div>
          </div>
          {poll.status === "open" && (
            <p className="text-sm">
              Send people to the <Link to="/vote" className="font-semibold underline">voting page</Link>. Votes show up here as they come in.
            </p>
          )}
        </section>
      )}
    </div>
  );
}