import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { editorDb, liveRun, logReject, rows } from "@/lib/db.server";
import { FORMAT_EXAMPLE, THEMES, parseLine } from "@/lib/room-protocol";
import { askOasisCrowd, mirrorToOasis } from "@/lib/oasis.server";

const ID = z.string().min(1).max(64);

// The gate every room message passes through before it reaches the wall. Pure checks against
// stored records: the reader must be in the crowd and unedited, and the cited comment must be
// a real comment that reader is built from. Anything else is thrown out and logged.
async function ingest(db, run, lines) {
  const [personaRows, reactionRows] = await Promise.all([
    db.entities.Persona.filter({ publication_id: run.publication_id }, { limit: 100 }),
    db.entities.Reaction.filter({ run_id: run.id }, { limit: 100 }),
  ]);
  const personas = rows(personaRows);
  const reacted = new Set(rows(reactionRows).map((r) => r.persona_id));
  const parsed = lines.map((raw) => ({ raw, p: parseLine(raw) }));
  const refs = [...new Set(parsed.map((x) => x.p?.ref).filter(Boolean))];
  const comments = refs.length
    ? rows(await db.entities.Comment.filter({ publication_id: run.publication_id, ref: { $in: refs } }, { limit: 100 }))
    : [];

  let accepted = 0;
  let rejected = 0;
  for (const { raw, p } of parsed) {
    const persona = p && personas.find((x) => x.name.toLowerCase() === p.name.toLowerCase());
    const comment = p && comments.find((c) => c.ref === p.ref);
    const fail = !p
      ? ["bad_format", `Expected: ${FORMAT_EXAMPLE}`]
      : !persona
        ? ["unknown_persona", `"${p.name}" is not a reader in this crowd.`]
        : run.kind === "rewrite" && persona.half !== "holdout"
          ? ["not_on_jury", `${persona.name} trained the rewrite, so can't score it.`]
          : new Date(persona.updated_date) > new Date(run.created_date)
            ? ["crowd_edited", `${persona.name} was edited after this run started.`]
            : !p.ref
              ? ["no_evidence", `${persona.name}'s reaction cites no comment.`]
              : !comment
                ? ["no_evidence", `comment#${p.ref} does not exist.`]
                : !(persona.comment_refs ?? []).includes(p.ref)
                  ? ["no_evidence", `comment#${p.ref} is real, but ${persona.name} is not built from it.`]
                  : reacted.has(persona.id)
                    ? ["duplicate", `${persona.name} already reacted in this run.`]
                    : null;
    if (fail) {
      await logReject(db, { publication_id: run.publication_id, run_id: run.id, rule: fail[0], detail: fail[1], raw });
      rejected++;
      continue;
    }
    reacted.add(persona.id);
    await db.entities.Reaction.create({
      run_id: run.id,
      persona_id: persona.id,
      persona_name: persona.name,
      segment_name: persona.segment_name,
      half: persona.half,
      verdict: p.verdict,
      quote: p.quote.slice(0, 300),
      comment_ref: p.ref,
      comment_text: comment.text.slice(0, 500),
      theme: p.theme,
    });
    accepted++;
  }
  return { accepted, rejected };
}

async function runningRun(db, id) {
  const run = await db.entities.Run.get(id);
  return run.status === "running" ? run : null;
}

export const startRun = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ ad_id: ID, rewrite_id: ID.optional() }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const ad = await db.entities.Ad.get(data.ad_id);
    const publication_id = ad.publication_id;
    const [pub, count, segments, live, runRows] = await Promise.all([
      db.entities.Publication.get(publication_id),
      db.entities.Comment.count({ publication_id }),
      db.entities.Segment.filter({ publication_id }, { limit: 10 }),
      liveRun(db, publication_id),
      db.entities.Run.filter({ ad_id: ad.id, status: { $ne: "failed" } }, { limit: 20 }),
    ]);
    const min = pub.min_comments ?? 50;
    if (count < min) {
      const detail = `Not enough data yet: ${count} of ${min} comments. This publication can't sell tests until it has ${min}.`;
      await logReject(db, { publication_id, rule: "not_enough_data", detail, raw: `Test requested for "${ad.headline}"` });
      return { error: detail };
    }
    const segment_ids = rows(segments).map((s) => s.id);
    if (!segment_ids.length) return { error: "Build the reader crowd first." };
    if (live) return { error: "A run is already live. Close it first." };
    const runs = rows(runRows);
    let text = { headline: ad.headline, body: ad.body };
    if (data.rewrite_id) {
      const rw = await db.entities.Rewrite.get(data.rewrite_id);
      if (rw.ad_id !== ad.id || rw.status !== "accepted") return { error: "That rewrite was blocked and can't be tested." };
      if (!runs.some((r) => r.kind === "original" && r.status === "complete")) return { error: "Test the original ad first." };
      if (runs.some((r) => r.rewrite_id === rw.id)) return { error: "This rewrite was already scored." };
      text = { headline: rw.headline, body: rw.body };
    } else if (runs.some((r) => r.kind === "original")) {
      return { error: "This ad was already tested. Upload a new ad to run another test." };
    }
    const run = await db.entities.Run.create({
      publication_id,
      ad_id: ad.id,
      rewrite_id: data.rewrite_id,
      kind: data.rewrite_id ? "rewrite" : "original",
      status: "running",
      ...text,
    });
    return { run, segment_ids };
  });

// One crowd agent speaks for one reader group and posts a line per reader in the room format.
export const crowdTurn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ run_id: ID, segment_id: ID }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const run = await runningRun(db, data.run_id);
    if (!run) return { error: "This run is not live." };
    const [segment, personaRows] = await Promise.all([
      db.entities.Segment.get(data.segment_id),
      db.entities.Persona.filter({ segment_id: data.segment_id, ...(run.kind === "rewrite" ? { half: "holdout" } : {}) }, { limit: 10 }),
    ]);
    const personas = rows(personaRows);
    if (!personas.length) return { accepted: 0, rejected: 0 };
    const refs = personas.flatMap((p) => p.comment_refs ?? []);
    const comments = rows(await db.entities.Comment.filter({ publication_id: run.publication_id, ref: { $in: refs } }, { limit: 100 }));
    const prompt = `You are the crowd agent for the reader group "${segment.name}" (${segment.description}). You voice these AI readers of a newsletter. Each one is built from the real reader comments listed under their name.
${personas
  .map((p) => `${p.name}: ${p.situation}\n${comments.filter((c) => p.comment_refs.includes(c.ref)).map((c) => `  comment#${c.ref}: "${c.text}"`).join("\n")}`)
  .join("\n")}

A brand wants to sponsor the newsletter with this ad:
HEADLINE: ${run.headline}
BODY: ${run.body}

Post exactly one line per reader, reacting as that reader honestly would, in this exact format:
REACTION | <reader name> | <BUY, SCROLL or ROAST> | "<one sentence in the reader's own voice>" | comment#<id> | theme:<${THEMES.join(", ")}>
BUY means they would click or buy. SCROLL means they would scroll past. ROAST means they would mock or object to the ad. Do not be kind: react the way the comments say this person thinks. The comment id must be one of that reader's own comments above, the one that best explains the reaction. theme is the main reason for the reaction. Reply with only those lines.`;
    // Live path: the crowd agent in the Oasis room. Safe mode: same prompt through Base44 AI if Oasis is
    // not configured or has not answered in time. Either way every line goes through the same ingest gate.
    let lines = [];
    let mode = "oasis";
    try {
      lines = await askOasisCrowd(prompt, personas.map((p) => p.name));
    } catch (e) {
      console.error("[oasis]", e);
    }
    if (!lines.length) {
      mode = "safe";
      const out = await db.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: { type: "object", properties: { messages: { type: "array", items: { type: "string" } } }, required: ["messages"] },
      });
      lines = out.messages ?? [];
    }
    const result = await ingest(db, run, lines.slice(0, 6).map((m) => String(m).slice(0, 500)));
    return { ...result, mode };
  });

// Anything typed or pasted into the room (for example lines copied from an outside agent room) goes through the same gate.
export const postToRoom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ run_id: ID, text: z.string().trim().min(1).max(5000) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const run = await runningRun(db, data.run_id);
    if (!run) return { error: "This run is closed. Messages are only accepted while a run is live." };
    await mirrorToOasis(data.text);
    return ingest(db, run, data.text.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20));
  });

export const finishRun = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ run_id: ID }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const run = await runningRun(db, data.run_id);
    if (!run) return { ok: true };
    const reactions = rows(await db.entities.Reaction.filter({ run_id: run.id }, { limit: 100 }));
    if (!reactions.length) {
      await db.entities.Run.update(run.id, { status: "failed" });
      return { error: "No valid reactions came in, so this run was cancelled and nothing is owed." };
    }
    const n = (list, v) => list.filter((r) => r.verdict === v).length;
    const jury = reactions.filter((r) => r.half === "holdout");
    const themes = {};
    for (const r of reactions) if (r.verdict !== "BUY") themes[r.theme] = (themes[r.theme] ?? 0) + 1;
    await db.entities.Theme.deleteMany({ run_id: run.id });
    const themeRows = Object.entries(themes).map(([name, count]) => ({ run_id: run.id, name, count }));
    if (themeRows.length) await db.entities.Theme.bulkCreate(themeRows);
    await db.entities.Run.update(run.id, {
      status: "complete",
      buy_count: n(reactions, "BUY"),
      scroll_count: n(reactions, "SCROLL"),
      roast_count: n(reactions, "ROAST"),
      total: reactions.length,
      holdout_buy: n(jury, "BUY"),
      holdout_total: jury.length,
    });
    if (run.kind === "original") {
      const [pub, ad] = await Promise.all([db.entities.Publication.get(run.publication_id), db.entities.Ad.get(run.ad_id)]);
      const amount = pub.test_price ?? 500;
      const publisher_amount = Math.round(amount * (pub.publisher_share_percent ?? 70)) / 100;
      await db.entities.Payout.create({
        publication_id: pub.id,
        run_id: run.id,
        ad_id: ad.id,
        brand_name: ad.brand_name,
        ad_headline: ad.headline,
        amount,
        publisher_amount,
        platform_amount: amount - publisher_amount,
        status: "owed",
      });
    }
    return { ok: true };
  });

async function scoredAd(db, ad_id) {
  const ad = await db.entities.Ad.get(ad_id);
  const scored = rows(await db.entities.Run.filter({ ad_id, kind: "rewrite", status: "complete" }, { limit: 1 }))[0];
  return { ad, scored };
}

// Human step: the publisher signs off the final report.
export const approveReport = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ ad_id: ID }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const { ad, scored } = await scoredAd(db, data.ad_id);
    if (!scored) return { error: "Score the rewrite on the hold-out half before approving the report." };
    await db.entities.Ad.update(ad.id, { report_approved_by: context.user.full_name || context.user.email });
    return { ok: true };
  });

export const bookSponsorship = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ ad_id: ID }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const { ad } = await scoredAd(db, data.ad_id);
    if (!ad.report_approved_by) return { error: "The publisher has to approve the report first." };
    await db.entities.Ad.update(ad.id, { sponsorship_booked: true });
    return { ok: true };
  });