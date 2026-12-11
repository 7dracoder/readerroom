import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { currentPublication, editorDb, liveRun, logReject, rows } from "@/lib/db.server";
import { SAMPLE_COMMENTS } from "@/lib/sample-comments.server";

const SOURCE = z.enum(["comment", "reply_email", "poll_answer"]);

export const savePublication = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ name: z.string().trim().min(2).max(80), niche: z.string().trim().max(80).optional(), subscriber_count: z.number().min(0).max(1e9).optional() }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const pub = await currentPublication(db);
    if (pub) await db.entities.Publication.update(pub.id, data);
    else await db.entities.Publication.create({ ...data, test_price: 500, publisher_share_percent: 70, min_comments: 50 });
    return { ok: true };
  });

async function insertComments(db, texts, source) {
  const pub = await currentPublication(db);
  if (!pub) return { error: "Set up the publication first." };
  const clean = texts.map((t) => String(t ?? "").trim().slice(0, 1000)).filter((t) => t.length >= 10).slice(0, 500);
  if (!clean.length) return { error: "No comments found. Each comment needs at least 10 characters." };
  const last = rows(await db.entities.Comment.filter({ publication_id: pub.id }, { sort: "-ref", limit: 1 }))[0];
  const start = (last?.ref ?? 4000) + 1;
  await db.entities.Comment.bulkCreate(clean.map((text, i) => ({ publication_id: pub.id, ref: start + i, text, source })));
  return { added: clean.length };
}

export const addComments = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ texts: z.array(z.string().max(2000)).min(1).max(500), source: SOURCE }))
  .handler(({ data, context }) => insertComments(editorDb(context), data.texts, data.source));

export const importCommentsFile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ file_uri: z.string().min(1).max(500), source: SOURCE }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const res = await db.integrations.Core.ExtractDataFromUploadedFile({
      file_url: data.file_uri,
      json_schema: {
        type: "object",
        properties: { comments: { type: "array", items: { type: "object", properties: { text: { type: "string", description: "The full text of one reader comment" } } } } },
      },
    });
    if (res.status !== "success") return { error: `We couldn't read that file. ${res.details ?? ""}` };
    const list = Array.isArray(res.output) ? res.output : res.output?.comments ?? [];
    return insertComments(db, list.map((c) => (typeof c === "string" ? c : c?.text)), data.source);
  });

export const loadSampleComments = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(({ context }) => insertComments(editorDb(context), SAMPLE_COMMENTS, "sample"));

// Rule: the crowd cannot change while a run is live. Checked here, not in a prompt.
async function crowdLocked(db, pub, what) {
  const run = await liveRun(db, pub.id);
  if (!run) return null;
  await logReject(db, { publication_id: pub.id, run_id: run.id, rule: "crowd_edited", detail: `Blocked: ${what} while a run is live.`, raw: what });
  return { error: "A run is live. The crowd can't be changed until it finishes. This attempt was logged." };
}

export const buildCrowd = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = editorDb(context);
    const pub = await currentPublication(db);
    if (!pub) return { error: "Set up the publication first." };
    const locked = await crowdLocked(db, pub, "rebuild the crowd");
    if (locked) return locked;
    const comments = rows(await db.entities.Comment.filter({ publication_id: pub.id }, { sort: "ref", limit: 300 }));
    if (comments.length < 12) return { error: `Only ${comments.length} comments so far. Add at least 12 to build a crowd.` };

    const out = await db.integrations.Core.InvokeLLM({
      prompt: `You build an AI reader crowd for the newsletter "${pub.name}"${pub.niche ? ` (${pub.niche})` : ""} from its real reader comments.
Sort the readers behind these comments into exactly 4 groups by what they care about, for example "busy parents" or "budget hunters". Give each group a short lowercase name and a one-sentence description.
For each group create exactly 3 AI readers. Each AI reader has an invented first name (never a name, handle or identifying detail taken from a comment), a one-sentence life situation paraphrased from the comments, and comment_refs: the ids of 2 to 4 real comments this reader is built from. Use only ids from the list below, and do not reuse a comment for two readers. All 12 names must be different.

Comments:
${comments.map((c) => `#${c.ref}: ${c.text.slice(0, 300)}`).join("\n")}`,
      response_json_schema: {
        type: "object",
        properties: {
          segments: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                description: { type: "string" },
                personas: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: { name: { type: "string" }, situation: { type: "string" }, comment_refs: { type: "array", items: { type: "number" } } },
                    required: ["name", "situation", "comment_refs"],
                  },
                },
              },
              required: ["name", "description", "personas"],
            },
          },
        },
        required: ["segments"],
      },
    });

    // Code check: a reader only exists if at least one of its cited comments is real.
    const real = new Set(comments.map((c) => c.ref));
    const names = new Set();
    const segments = (out.segments ?? [])
      .slice(0, 4)
      .map((s) => ({
        name: String(s.name ?? "").slice(0, 60),
        description: String(s.description ?? "").slice(0, 300),
        personas: (s.personas ?? [])
          .slice(0, 3)
          .map((p) => ({
            name: String(p.name ?? "").replace(/\|/g, "").trim().slice(0, 40),
            situation: String(p.situation ?? "").slice(0, 300),
            comment_refs: [...new Set((p.comment_refs ?? []).map(Number).filter((r) => real.has(r)))].slice(0, 5),
          }))
          .filter((p) => p.name && p.comment_refs.length && !names.has(p.name.toLowerCase()) && names.add(p.name.toLowerCase())),
      }))
      .filter((s) => s.name && s.personas.length);
    if (!segments.length) return { error: "The crowd builder returned no readers backed by real comments. Try again." };

    await db.entities.Persona.deleteMany({ publication_id: pub.id });
    await db.entities.Segment.deleteMany({ publication_id: pub.id });
    let i = 0;
    for (const s of segments) {
      const seg = await db.entities.Segment.create({ publication_id: pub.id, name: s.name, description: s.description });
      await db.entities.Persona.bulkCreate(
        // Alternating halves: the rewriter learns from "train" readers, "holdout" readers score the rewrite.
        s.personas.map((p) => ({ ...p, publication_id: pub.id, segment_id: seg.id, segment_name: s.name, half: i++ % 2 ? "holdout" : "train" })),
      );
    }
    return { readers: i };
  });

export const updatePersona = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(64), name: z.string().trim().min(1).max(40), situation: z.string().trim().max(300) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const persona = await db.entities.Persona.get(data.id);
    const locked = await crowdLocked(db, { id: persona.publication_id }, `edit the reader "${persona.name}"`);
    if (locked) return locked;
    await db.entities.Persona.update(persona.id, { name: data.name.replace(/\|/g, ""), situation: data.situation });
    return { ok: true };
  });

const ALL = ["Clip", "Payout", "RejectedEvent", "Poll", "Theme", "Reaction", "Rewrite", "Run", "Claim", "Ad", "Persona", "Segment", "Comment", "Publication"];

export const clearEverything = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = editorDb(context);
    for (const name of ALL) await db.entities[name].deleteMany({ created_date: { $exists: true } });
    return { ok: true };
  });