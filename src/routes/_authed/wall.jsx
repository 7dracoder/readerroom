import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import RejectedLog from "@/components/RejectedLog";
import ReactionCard from "@/components/wall/ReactionCard";
import ReactionClip from "@/components/wall/ReactionClip";
import RoomInput from "@/components/wall/RoomInput";
import WallTally from "@/components/wall/WallTally";
import useAdState from "@/hooks/useAdState";
import useClips from "@/hooks/useClips";
import useWall from "@/hooks/useWall";
import { rewriteAd } from "@/lib/ad-fns";
import { call } from "@/lib/call";
import { crowdTurn, finishRun, startRun } from "@/lib/run-fns";

export const Route = createFileRoute("/_authed/wall")({
  head: () => ({ meta: [{ title: "Reaction wall · ReaderRoom" }] }),
  component: WallPage,
});

function WallPage() {
  const { loading, ad, run, original, rewrite, rewriteRun, reload } = useAdState();
  const fns = { start: useServerFn(startRun), turn: useServerFn(crowdTurn), finish: useServerFn(finishRun), rewrite: useServerFn(rewriteAd) };
  const [busy, setBusy] = useState("");
  const [liveId, setLiveId] = useState(null);
  const runId = liveId ?? run?.id;
  const { reactions, rejected } = useWall(runId);
  const { clips, starting, start } = useClips(runId);

  async function test(rewrite_id) {
    setBusy("run");
    const res = await call(() => fns.start({ data: { ad_id: ad.id, rewrite_id } }));
    if (res) {
      const run_id = res.run.id;
      setLiveId(run_id);
      await Promise.all(res.segment_ids.map((segment_id) => call(() => fns.turn({ data: { run_id, segment_id } }))));
      await call(() => fns.finish({ data: { run_id } }));
    }
    await reload();
    setLiveId(null);
    setBusy("");
  }
  async function act(id, fn, ok) {
    setBusy(id);
    await call(fn, ok);
    await reload();
    setBusy("");
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (!ad) return <p className="border border-foreground bg-card p-6">No ad to test yet. <Link to="/brand" className="underline">Upload an ad</Link> first.</p>;

  const live = busy === "run" || run?.status === "running";
  const canRewrite = original?.status === "complete" && rewrite?.status !== "accepted";
  const canScore = rewrite?.status === "accepted" && !rewriteRun;
  const shown = run ?? ad;
  return (
    <div className="space-y-6">
      <section>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {ad.brand_name} · {run?.kind === "rewrite" ? "rewritten ad, scored by the jury half only" : "original ad"}{live ? " · live" : ""}
        </p>
        <h1 className="font-heading text-3xl font-bold">{shown.headline}</h1>
        <p className="mt-1 max-w-3xl text-sm">{shown.body}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {!original && <Button disabled={!!busy} onClick={() => test()}>{busy === "run" && <Loader2 className="h-4 w-4 animate-spin" />}Test this ad on the crowd</Button>}
          {canRewrite && <Button disabled={!!busy} onClick={() => act("rewrite", () => fns.rewrite({ data: { ad_id: ad.id } }), "Rewrite accepted by the claims checker.")}>{busy === "rewrite" && <Loader2 className="h-4 w-4 animate-spin" />}{busy === "rewrite" ? "Rewriting from the training half..." : "Rewrite the ad"}</Button>}
          {canScore && <Button disabled={!!busy} onClick={() => test(rewrite.id)}>{busy === "run" && <Loader2 className="h-4 w-4 animate-spin" />}Score the rewrite on the jury</Button>}
          {run?.status === "running" && !busy && <Button variant="outline" onClick={() => act("close", () => fns.finish({ data: { run_id: run.id } }))}>Close this run</Button>}
          {rewriteRun?.status === "complete" && <Button asChild><Link to="/scoreboard">See the scoreboard</Link></Button>}
        </div>
        {canScore && <p className="mt-3 border-l-4 border-primary bg-card p-3 text-sm"><span className="font-semibold">New version:</span> {rewrite.headline}. {rewrite.body}</p>}
      </section>

      <WallTally reactions={reactions} />

      {reactions.length === 0 ? (
        <p className="border border-dashed border-foreground/40 p-8 text-center text-sm text-muted-foreground">
          {live ? "The crowd agents are reading the ad..." : "The wall is empty. Start the test and reactions appear here as they come in."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reactions.map((r) => (
            <ReactionCard key={r.id} reaction={r}>
              <ReactionClip clip={clips[r.id]} starting={starting[r.id]} onMake={() => start(r.id)} />
            </ReactionCard>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {run?.status === "running" || liveId ? <RoomInput runId={runId} /> : <p className="text-sm text-muted-foreground">The room accepts messages only while a run is live.</p>}
        <RejectedLog events={rejected} />
      </div>
    </div>
  );
}