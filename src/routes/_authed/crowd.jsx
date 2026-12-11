import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import ConfirmButton from "@/components/ConfirmButton";
import CommentImport from "@/components/crowd/CommentImport";
import { Input } from "@/components/ui/input";
import PublicationForm from "@/components/crowd/PublicationForm";
import usePublication from "@/hooks/usePublication";
import { call } from "@/lib/call";
import { buildCrowd, clearEverything, updatePersona } from "@/lib/crowd-fns";
import { rows } from "@/lib/rows";

export const Route = createFileRoute("/_authed/crowd")({
  head: () => ({ meta: [{ title: "Reader crowd · ReaderRoom" }] }),
  component: CrowdPage,
});

function CrowdPage() {
  const { loading, publication, commentCount, reload } = usePublication();
  const build = useServerFn(buildCrowd);
  const clear = useServerFn(clearEverything);
  const update = useServerFn(updatePersona);
  const [segId, setSegId] = useState(null);
  const [personaId, setPersonaId] = useState(null);
  const [edit, setEdit] = useState(null);
  const [showImport, setShowImport] = useState(false);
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
  const segs = crowd.segments;
  const seg = segs.find((x) => x.id === segId) ?? segs[0];
  const segPersonas = seg ? crowd.personas.filter((p) => p.segment_id === seg.id) : [];
  const persona = segPersonas.find((p) => p.id === personaId) ?? segPersonas[0];
  const evidence = persona ? crowd.comments.filter((c) => (persona.comment_refs ?? []).includes(c.ref)) : [];
  const jury = crowd.personas.filter((p) => p.half === "holdout").length;
  const tile = "rounded-2xl bg-neutral-100 p-4";

  async function saveEdit(e) {
    e.preventDefault();
    setBusy("edit");
    if (await call(() => update({ data: { id: persona.id, ...edit } }), "Reader updated.")) setEdit(null);
    await loadCrowd();
    setBusy("");
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-neutral-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{publication.name}</h1>
            <p className="text-neutral-500">
              {publication.niche || "Newsletter"}
              {publication.subscriber_count ? ` · ${Number(publication.subscriber_count).toLocaleString()} readers` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setShowImport((v) => !v)}>
              <Upload className="h-4 w-4" /> {showImport ? "Hide" : "Add data"}
            </Button>
            <Button disabled={!!busy || commentCount < 12} onClick={() => run("build", () => build(), "Crowd built.")}>
              {busy === "build" && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy === "build" ? `Reading ${commentCount} comments...` : segs.length ? "Rebuild the crowd" : "Build the crowd"}
            </Button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className={tile}>
            <p className="text-sm text-neutral-500">Comments used</p>
            <p className="text-3xl font-semibold tabular-nums">{commentCount.toLocaleString()}</p>
          </div>
          <div className={tile}>
            <p className="text-sm text-neutral-500">Segments</p>
            <p className="text-3xl font-semibold">{segs.length}</p>
          </div>
          <div className={tile}>
            <p className="text-sm text-neutral-500">AI readers</p>
            <p className="text-3xl font-semibold">{crowd.personas.length}</p>
            <p className="text-xs text-neutral-500">{jury} jury · {crowd.personas.length - jury} training</p>
          </div>
          <div className={tile}>
            <p className="text-sm text-neutral-500">Status</p>
            {ready ? (
              <span className="mt-1 inline-block rounded-md bg-emerald-100 px-2 py-1 font-medium text-emerald-800">Ready to sell</span>
            ) : (
              <span className="mt-1 inline-block rounded-md bg-amber-100 px-2 py-1 font-medium text-amber-800">{min - commentCount} more comments needed</span>
            )}
          </div>
        </div>

        {showImport && (
          <div className="mt-5">
            <CommentImport onDone={reload} />
          </div>
        )}

        {segs.length > 0 && (
          <>
            <p className="mt-6 text-neutral-500">Segments</p>
            <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
              {segs.map((x, i) => {
                const n = crowd.personas.filter((p) => p.segment_id === x.id);
                const active = seg?.id === x.id;
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => {
                      setSegId(x.id);
                      setPersonaId(null);
                      setEdit(null);
                    }}
                    className={`rounded-2xl border p-4 text-left transition ${active ? "border-sky-300 bg-sky-50/40" : "border-neutral-200 hover:border-neutral-300"}`}
                  >
                    <p className="flex items-center gap-2 font-semibold capitalize">
                      <span className={`h-2.5 w-2.5 rounded-full ${DOTS[i % DOTS.length]}`} />
                      {x.name}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{x.description}</p>
                    <p className="mt-1 text-sm text-neutral-500">{n.length} personas · {n.reduce((a, p) => a + (p.comment_refs?.length ?? 0), 0)} comments</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {segPersonas.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPersonaId(p.id);
                    setEdit(null);
                  }}
                  className={`rounded-full border px-3 py-1 text-sm ${persona?.id === p.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 text-neutral-600 hover:border-neutral-400"}`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            {persona && (
              <div className="mt-4 grid gap-4 md:grid-cols-[2fr_3fr]">
                <div className="rounded-2xl border border-neutral-200 p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 font-semibold text-violet-700">{initials(persona.name)}</span>
                    <div>
                      <p className="text-lg font-semibold">{persona.name}</p>
                      <p className="text-sm text-neutral-500">
                        <span className="capitalize">{seg.name}</span> · persona {segPersonas.indexOf(persona) + 1} of {segPersonas.length}
                      </p>
                    </div>
                  </div>
                  {edit ? (
                    <form onSubmit={saveEdit} className="mt-4 space-y-2">
                      <Input required maxLength={40} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-label="Reader name" />
                      <Input maxLength={300} value={edit.situation} onChange={(e) => setEdit({ ...edit, situation: e.target.value })} aria-label="Situation" />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={!!busy}>{busy === "edit" ? "Saving..." : "Save"}</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className="mt-4 text-neutral-600">{persona.situation}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className={`rounded-full px-3 py-1 text-sm ${persona.half === "holdout" ? "bg-purple-100 text-purple-700" : "bg-sky-100 text-sky-700"}`}>
                          {persona.half === "holdout" ? "Jury: scores rewrites" : "Training: teaches the rewriter"}
                        </span>
                        <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm text-neutral-600">{evidence.length} real comments</span>
                      </div>
                      <button type="button" onClick={() => setEdit({ name: persona.name, situation: persona.situation ?? "" })} className="mt-4 text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900">
                        Edit this reader
                      </button>
                    </>
                  )}
                </div>
                <div className="rounded-2xl border border-neutral-200 p-5">
                  <p className="text-lg font-semibold">Evidence behind {persona.name}</p>
                  <div className="mt-3 space-y-4">
                    {evidence.map((c) => (
                      <blockquote key={c.id} className="border-l-2 border-neutral-300 pl-4">
                        <p className="font-serif text-lg leading-snug">"{c.text}"</p>
                        <p className="mt-1 text-sm text-neutral-500">comment #{c.ref}{c.source && c.source !== "comment" ? ` · ${c.source.replace("_", " ")}` : ""}</p>
                      </blockquote>
                    ))}
                    {evidence.length === 0 && <p className="text-sm text-neutral-500">No comments found for this reader.</p>}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        {segs.length === 0 && <p className="mt-6 rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-neutral-500">No crowd yet. Add at least {min} reader comments, then build the crowd.</p>}
      </section>

      <section className="flex flex-wrap items-center gap-3">
        {segs.length > 0 && <Button asChild><Link to="/">Next: run the Gauntlet</Link></Button>}
        <ConfirmButton
          label="Start over"
          title="Delete everything?"
          description="This deletes the publication, every comment, the crowd, all ads, runs, polls and earnings records."
          action="Delete everything"
          disabled={!!busy}
          onConfirm={() => run("clear", () => clear())}
        />
        <p className="text-sm text-neutral-500">AI readers have invented names. Half are the jury: the rewriter never sees their reactions, and only they score a rewritten ad.</p>
      </section>
    </div>
  );
}

const DOTS = ["bg-violet-500", "bg-emerald-600", "bg-orange-700", "bg-sky-600"];
const initials = (n = "") => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
