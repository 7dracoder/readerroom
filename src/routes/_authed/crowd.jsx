import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import ConfirmButton from "@/components/ConfirmButton";
import CommentImport from "@/components/crowd/CommentImport";
import PersonaCard from "@/components/crowd/PersonaCard";
import PublicationForm from "@/components/crowd/PublicationForm";
import usePublication from "@/hooks/usePublication";
import { call } from "@/lib/call";
import { buildCrowd, clearEverything } from "@/lib/crowd-fns";
import { rows } from "@/lib/rows";

export const Route = createFileRoute("/_authed/crowd")({
  head: () => ({ meta: [{ title: "Reader crowd · ReaderRoom" }] }),
  component: CrowdPage,
});

function CrowdPage() {
  const { loading, publication, commentCount, reload } = usePublication();
  const build = useServerFn(buildCrowd);
  const clear = useServerFn(clearEverything);
  const [crowd, setCrowd] = useState({ segments: [], personas: [], comments: [] });
  const [busy, setBusy] = useState("");
  const pubId = publication?.id;

  const loadCrowd = useCallback(async () => {
    if (!pubId) return setCrowd({ segments: [], personas: [], comments: [] });
    const E = base44.entities;
    const [segments, personaRows] = await Promise.all([
      E.Segment.filter({ publication_id: pubId }, { sort: "created_date", limit: 10 }),
      E.Persona.filter({ publication_id: pubId }, { sort: "created_date", limit: 50 }),
    ]);
    const personas = rows(personaRows);
    const refs = personas.flatMap((p) => p.comment_refs ?? []);
    const comments = refs.length ? rows(await E.Comment.filter({ publication_id: pubId, ref: { $in: refs } }, { limit: 200 })) : [];
    setCrowd({ segments: rows(segments), personas, comments });
  }, [pubId]);
  useEffect(() => {
    loadCrowd();
  }, [loadCrowd]);

  async function run(id, fn, ok) {
    setBusy(id);
    await call(fn, ok);
    await reload();
    await loadCrowd();
    setBusy("");
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (!publication) return <PublicationForm onSaved={reload} />;

  const min = publication.min_comments ?? 50;
  const ready = commentCount >= min;
  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-6 border-b border-foreground pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">{publication.name} · reader crowd</p>
          <h1 className="font-heading text-3xl font-bold">Every AI reader is backed by real comments</h1>
          <p className={`mt-2 text-sm ${ready ? "text-emerald-700" : "text-amber-700"}`}>
            {ready ? "Enough data to sell ad tests." : `Not enough data yet: ${min - commentCount} more comments needed before you can sell tests.`}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-7xl font-bold leading-none tabular-nums">{commentCount}</p>
          <p className="font-mono text-xs text-muted-foreground">real comments · {min} needed</p>
        </div>
      </section>

      <CommentImport onDone={reload} />

      <section className="flex flex-wrap items-center gap-3">
        <Button disabled={!!busy || commentCount < 12} onClick={() => run("build", () => build(), "Crowd built.")}>
          {busy === "build" && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy === "build" ? `Reading ${commentCount} comments...` : crowd.segments.length ? "Rebuild the crowd" : "Build the crowd"}
        </Button>
        {crowd.segments.length > 0 && <Button asChild variant="outline"><Link to="/">Next: run the Gauntlet</Link></Button>}
        <ConfirmButton
          label="Start over"
          title="Delete everything?"
          description="This deletes the publication, every comment, the crowd, all ads, runs, polls and earnings records."
          action="Delete everything"
          disabled={!!busy}
          onConfirm={() => run("clear", () => clear())}
        />
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {crowd.segments.map((s) => (
          <section key={s.id} className="border border-foreground bg-card p-5">
            <h2 className="font-heading text-xl font-bold capitalize">{s.name}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{s.description}</p>
            <ul>
              {crowd.personas.filter((p) => p.segment_id === s.id).map((p) => (
                <PersonaCard key={p.id} persona={p} comments={crowd.comments.filter((c) => p.comment_refs.includes(c.ref))} onSaved={loadCrowd} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="border-t border-border pt-4 text-xs text-muted-foreground">
        AI readers have invented names. Half of them are the jury: the rewriter never sees their reactions, and only they score a rewritten ad.
      </p>
    </div>
  );
}