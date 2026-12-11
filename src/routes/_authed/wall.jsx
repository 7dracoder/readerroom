import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import RoomInput from "@/components/wall/RoomInput";
import AgentFeed from "@/components/live/AgentFeed";
import BeforeAfter from "@/components/live/BeforeAfter";
import CrowdGrid from "@/components/live/CrowdGrid";
import LiveResults from "@/components/live/LiveResults";
import useReveal from "@/components/live/useReveal";
import useAdState from "@/hooks/useAdState";
import useWall from "@/hooks/useWall";
import { rewriteAd } from "@/lib/ad-fns";
import { call } from "@/lib/call";
import { rows } from "@/lib/rows";
import { crowdTurn, finishRun, startRun } from "@/lib/run-fns";

export const Route = createFileRoute("/_authed/wall")({
  head: () => ({ meta: [{ title: "Live room · ReaderRoom" }] }),
  component: WallPage,
});

function ModeBadge({ mode }) {
  if (!mode) return null;
  const { oasis, total } = mode;
  return oasis === 0 ? (
    <span className="rounded-full border border-[#f59e0b] bg-[#f59e0b]/15 px-3 py-1 font-mono text-xs font-bold text-[#f59e0b]">SAFE MODE</span>
  ) : (
    <span className="flex items-center gap-2 rounded-full border border-[#22c55e] bg-[#22c55e]/15 px-3 py-1 font-mono text-xs font-bold text-[#22c55e]">
      <span className="h-2 w-2 animate-ping rounded-full bg-[#22c55e]" />
      LIVE VIA OASIS{oasis < total ? ` · ${oasis}/${total} agents (rest in safe mode)` : ""}
    </span>
  );
}

function WallPage() {
  const { loading, ad, run, original, rewrite, rewriteRun, reload } = useAdState();
  const fns = { start: useServerFn(startRun), turn: useServerFn(crowdTurn), finish: useServerFn(finishRun), rewrite: useServerFn(rewriteAd) };
  const [busy, setBusy] = useState("");
  const [liveId, setLiveId] = useState(null);
  const [mode, setMode] = useState(null);
  const [system, setSystem] = useState([]);
  const [crowd, setCrowd] = useState({ segments: [], personas: [] });
  const runId = liveId ?? run?.id;
  const { reactions, rejected } = useWall(runId);
  const revealed = useReveal(reactions);
  const feedRef = useRef(null);

  const say = (text, extra = {}) => setSystem((s) => [...s, { id: `sys-${Date.now()}-${s.length}`, at: Date.now(), text, ...extra }]);

  useEffect(() => {
    if (!ad?.publication_id) return;
    const E = base44.entities;
    Promise.all([
      E.Segment.filter({ publication_id: ad.publication_id }, { sort: "created_date", limit: 10 }),
      E.Persona.filter({ publication_id: ad.publication_id }, { sort: "created_date", limit: 50 }),
    ]).then(([s, p]) => setCrowd({ segments: rows(s), personas: rows(p) }));
  }, [ad?.publication_id]);

  async function test(rewrite_id) {
    setBusy("run");
    setMode(null);
    const res = await call(() => fns.start({ data: { ad_id: ad.id, rewrite_id } }));
    if (res) {
      const run_id = res.run.id;
      setLiveId(run_id);
      const voters = rewrite_id ? crowd.personas.filter((p) => p.half === "holdout").length : crowd.personas.length;
      say(`Room opened · ${res.segment_ids.length} crowd agents · ${voters} readers voting · run #${run_id.slice(-4)}`);
      const results = await Promise.all(res.segment_ids.map((segment_id) => call(() => fns.turn({ data: { run_id, segment_id } }))));
      const modes = results.filter(Boolean).map((r) => r.mode);
      setMode(modes.length ? { oasis: modes.filter((m) => m === "oasis").length, total: modes.length } : null);
      await call(() => fns.finish({ data: { run_id } }));
      say(`Run #${run_id.slice(-4)} closed`);
    }
    await reload();
    setLiveId(null);
    setBusy("");
  }

  async function doRewrite() {
    setBusy("rewrite");
    say("Creative Agent is reading the training half's complaints...");
    const res = await call(() => fns.rewrite({ data: { ad_id: ad.id } }), "Rewrite accepted by the claims checker.");
    await reload();
    if (res?.rewrite_id) {
      const rw = await base44.entities.Rewrite.get(res.rewrite_id).catch(() => null);
      if (rw) say(rw.headline, { kind: "creative", sub: `${rw.body} · trained on ${rw.trained_on} complaints from the training half` });
    }
    setBusy("");
  }

  async function act(id, fn) {
    setBusy(id);
    await call(fn);
    await reload();
    setBusy("");
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (!ad)
    return (
      <p className="border border-foreground bg-card p-6">
        No ad to test yet. <Link to="/brand" className="underline">Upload an ad</Link> first.
      </p>
    );

  const live = busy === "run" || run?.status === "running";
  const canRewrite = original?.status === "complete" && rewrite?.status !== "accepted";
  const canScore = rewrite?.status === "accepted" && !rewriteRun;
  const shown = run ?? ad;
  const isRewriteRun = run?.kind === "rewrite";
  const status =
    busy === "rewrite"
      ? "Creative Agent is rewriting..."
      : live
        ? `${isRewriteRun ? "The jury is scoring the rewrite" : "The crowd is reading the ad"} · ${revealed.length} reacted`
        : rewriteRun?.status === "complete"
          ? "Complete"
          : run?.status === "complete"
            ? "Run complete"
            : "Idle";

  return (
    <div className="-mx-4 space-y-5 rounded-2xl bg-zinc-950 p-5 text-white sm:-mx-6 lg:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-widest text-white/50">
              {ad.brand_name} · {isRewriteRun ? "rewritten ad, scored by the jury half only" : "original ad"}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs">
              {(live || busy === "rewrite") && <Loader2 className="h-3 w-3 animate-spin" />}
              {status}
            </span>
            <ModeBadge mode={mode} />
          </div>
          <h1 className="mt-2 font-heading text-3xl font-bold leading-tight lg:text-4xl">{shown.headline}</h1>
          <p className="mt-1 max-w-3xl text-white/70">{shown.body}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!original && (
            <Button size="lg" disabled={!!busy} onClick={() => test()}>
              {busy === "run" && <Loader2 className="h-4 w-4 animate-spin" />}Test this ad on the crowd
            </Button>
          )}
          {canRewrite && (
            <Button size="lg" disabled={!!busy} onClick={doRewrite}>
              {busy === "rewrite" && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy === "rewrite" ? "Rewriting..." : "Let the Creative Agent fix it"}
            </Button>
          )}
          {canScore && (
            <Button size="lg" disabled={!!busy} onClick={() => test(rewrite.id)}>
              {busy === "run" && <Loader2 className="h-4 w-4 animate-spin" />}Score the rewrite on the jury
            </Button>
          )}
          {run?.status === "running" && !busy && (
            <Button variant="outline" className="text-foreground" onClick={() => act("close", () => fns.finish({ data: { run_id: run.id } }))}>
              Close this run
            </Button>
          )}
        </div>
      </header>

      {canScore && (
        <p className="rounded-lg border-l-4 border-[#a855f7] bg-[#a855f7]/10 p-3 text-sm">
          <span className="font-semibold text-purple-300">New version:</span> {rewrite.headline}. {rewrite.body}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr] 2xl:grid-cols-[30fr_45fr_25fr]">
        <div ref={feedRef} className="order-2 2xl:order-1">
          <AgentFeed reactions={revealed} rejected={rejected} system={system} segments={crowd.segments} live={busy === "run" && revealed.length === 0}>
            {run?.status === "running" || liveId ? <RoomInput runId={runId} /> : <p className="text-center text-xs text-white/40">The room takes messages only while a run is live.</p>}
          </AgentFeed>
        </div>
        <div className="order-1 lg:col-span-2 2xl:order-2 2xl:col-span-1">
          <CrowdGrid segments={crowd.segments} personas={crowd.personas} reactions={revealed} live={busy === "run"} rewriteRun={isRewriteRun} />
        </div>
        <div className="order-3">
          <LiveResults
            reactions={revealed}
            rejectedCount={rejected.length}
            onFirewallClick={() => [...(feedRef.current?.querySelectorAll("[data-firewall]") ?? [])].pop()?.scrollIntoView({ behavior: "smooth", block: "center" })}
          />
        </div>
      </div>

      {original?.status === "complete" && rewriteRun?.status === "complete" && <BeforeAfter original={original} rewriteRun={rewriteRun} />}
    </div>
  );
}
