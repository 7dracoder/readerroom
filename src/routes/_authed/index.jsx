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
import { draftAdFromPage, rewriteAd, saveAd } from "@/lib/ad-fns";
import GauntletBar from "@/components/live/GauntletBar";
import BrandLogo from "@/components/live/BrandLogo";
import RoomToggle from "@/components/live/RoomToggle";
import { call } from "@/lib/call";
import { rows } from "@/lib/rows";
import { crowdTurn, finishRun, startRun } from "@/lib/run-fns";

export const Route = createFileRoute("/_authed/")({
  head: () => ({ meta: [{ title: "Run the Gauntlet · ReaderRoom" }] }),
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
  const fns = { start: useServerFn(startRun), turn: useServerFn(crowdTurn), finish: useServerFn(finishRun), rewrite: useServerFn(rewriteAd), draft: useServerFn(draftAdFromPage), save: useServerFn(saveAd) };
  const [step, setStep] = useState("");
  const [claims, setClaims] = useState([]);
  const [busy, setBusy] = useState("");
  const [liveId, setLiveId] = useState(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(null);
  const [system, setSystem] = useState([]);
  const [crowd, setCrowd] = useState({ segments: [], personas: [] });
  const runId = liveId ?? run?.id;
  const { reactions, rejected } = useWall(runId);
  const revealed = useReveal(reactions);
  const feedRef = useRef(null);
  const crowdRef = useRef(null);
  // One slow, eased scroll down to the crowd when the crowd starts reacting.
  const glideToCrowd = () => {
    const el = crowdRef.current;
    if (!el || typeof window === "undefined") return;
    const from = window.scrollY;
    const to = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 24);
    const ms = 1400;
    let t0;
    const step = (now) => {
      t0 ??= now;
      const k = Math.min(1, (now - t0) / ms);
      window.scrollTo(0, from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const say = (text, extra = {}) => setSystem((s) => [...s, { id: `sys-${Date.now()}-${s.length}`, at: Date.now(), text, ...extra }]);

  useEffect(() => {
    if (!ad?.publication_id) return;
    const E = base44.entities;
    Promise.all([
      E.Segment.filter({ publication_id: ad.publication_id }, { sort: "created_date", limit: 10 }),
      E.Persona.filter({ publication_id: ad.publication_id }, { sort: "created_date", limit: 50 }),
    ]).then(([s, p]) => setCrowd({ segments: rows(s), personas: rows(p) }));
  }, [ad?.publication_id]);

  async function test(rewrite_id, ad_id = ad?.id, keepBusy = false) {
    setBusy("run");
    setOpen(true);
    setMode(null);
    const res = await call(() => fns.start({ data: { ad_id, rewrite_id } }));
    if (res) {
      const run_id = res.run.id;
      setLiveId(run_id);
      glideToCrowd();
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
    if (!keepBusy) setBusy("");
    return !!res;
  }

  // End to end: draft (or take) the ad, check claims, crowd test, rewrite, jury re-test.
  async function runGauntlet(input) {
    setBusy("gauntlet");
    setSystem([]);
    try {
      let ad_in = input;
      if (!input.headline) {
        setStep("Reading the product page...");
        say("Reading the product page and drafting the brand's ad...");
        const d = await call(() => fns.draft({ data: { product_url: input.product_url } }));
        if (!d) return;
        ad_in = { product_url: input.product_url, ...d };
      }
      setStep("Checking claims...");
      say(`Claims checker is comparing the ad with ${new URL(input.product_url).hostname}...`);
      const saved = await call(() =>
        fns.save({ data: { brand_name: ad_in.brand_name || new URL(input.product_url).hostname.replace(/^www\./, ""), headline: ad_in.headline, body: ad_in.body, product_url: input.product_url, ...(ad_in.product_page_text ? { product_page_text: ad_in.product_page_text } : {}) } }),
      );
      if (!saved) return;
      say(saved.flagged ? `Claims checker flagged ${saved.flagged} claim${saved.flagged > 1 ? "s" : ""} not on the product page` : "Every claim matches the product page");
      await reload();
      setStep("Crowd is reacting...");
      if (!(await test(undefined, saved.ad_id, true))) return;
      setStep("Creative Agent is rewriting...");
      say("Creative Agent is reading the training half's complaints...");
      const rw = await call(() => fns.rewrite({ data: { ad_id: saved.ad_id } }));
      await reload();
      if (!rw?.rewrite_id) return;
      const r = await base44.entities.Rewrite.get(rw.rewrite_id).catch(() => null);
      if (r) say(r.headline, { kind: "creative", sub: `${r.body} · trained on ${r.trained_on} complaints from the training half` });
      setStep("Jury is scoring the rewrite...");
      await test(rw.rewrite_id, saved.ad_id, true);
    } finally {
      setStep("");
      setBusy("");
      await reload();
    }
  }

  useEffect(() => {
    if (!ad?.id) return setClaims([]);
    base44.entities.Claim.filter({ ad_id: ad.id, stage: "original" }, { limit: 20 }).then((c) => setClaims(rows(c)));
  }, [ad?.id]);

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
      <div className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 lg:p-6">
        <GauntletBar busy={!!busy} step={step} onRun={runGauntlet} />
        <p className="text-sm text-neutral-500">Or <Link to="/brand" className="underline">upload an ad by hand</Link>.</p>
      </div>
    );

  const live = busy === "run" || run?.status === "running";
  const canRewrite = original?.status === "complete";
  const canScore = rewrite?.status === "accepted" && !rewriteRun;
  const shown = run ?? ad;
  const isRewriteRun = run?.kind === "rewrite";
  const status =
    busy === "rewrite"
      ? "Creative Agent is rewriting..."
      : step
        ? step
      : live
        ? `${isRewriteRun ? "The jury is scoring the rewrite" : "The crowd is reading the ad"} · ${revealed.length} reacted`
        : rewriteRun?.status === "complete"
          ? "Complete"
          : run?.status === "complete"
            ? "Run complete"
            : "Idle";

  return (
    <div className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 lg:p-6">
      <GauntletBar busy={!!busy} step={step} onRun={runGauntlet} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <BrandLogo url={ad.product_url} name={ad.brand_name} />
            <span className="text-xs uppercase tracking-widest text-neutral-500">
              {ad.brand_name} · {isRewriteRun ? "rewritten ad, scored by the jury half only" : "original ad"}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-xs">
              {(live || busy === "rewrite") && <Loader2 className="h-3 w-3 animate-spin" />}
              {status}
            </span>
            <ModeBadge mode={mode} />
          </div>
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
              {busy === "rewrite" ? "Rewriting..." : rewrite ? "Rewrite again" : "Let the Creative Agent fix it"}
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

      <RoomToggle open={open} onToggle={() => setOpen((o) => !o)} reactions={revealed} />

      <div className={open ? "space-y-5" : "hidden"}>
      <div>
        <h1 className="text-3xl font-bold leading-tight lg:text-4xl">{shown.headline}</h1>
        <p className="mt-1 max-w-3xl text-neutral-600">{shown.body}</p>
        {claims.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {claims.map((c) => (
              <span key={c.id} title={c.evidence || "Not on the product page"} className={`rounded-full px-3 py-1 text-xs font-medium ${c.status === "supported" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {c.status === "supported" ? "✓" : "⚠"} {c.text}
              </span>
            ))}
          </div>
        )}
      </div>

      {canScore && (
        <p className="rounded-lg border-l-4 border-[#a855f7] bg-[#a855f7]/10 p-3 text-sm">
          <span className="font-semibold text-purple-700">New version:</span> {rewrite.headline}. {rewrite.body}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr] 2xl:grid-cols-[30fr_45fr_25fr]">
        <div ref={feedRef} className="order-2 2xl:order-1">
          <AgentFeed reactions={revealed} rejected={rejected} system={system} segments={crowd.segments} live={busy === "run" && revealed.length === 0}>
            {run?.status === "running" || liveId ? <RoomInput runId={runId} /> : <p className="text-center text-xs text-neutral-400">The room takes messages only while a run is live.</p>}
          </AgentFeed>
        </div>
        <div ref={crowdRef} className="order-1 lg:col-span-2 2xl:order-2 2xl:col-span-1">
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
    </div>
  );
}