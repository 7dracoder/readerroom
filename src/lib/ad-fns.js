import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { currentPublication, editorDb, logReject, rows } from "@/lib/db.server";
import { quoteOnPage } from "@/lib/room-protocol";

async function fetchPageText(url) {
  const host = new URL(url).hostname;
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(host)) return "";
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; ReaderRoomClaimsChecker/1.0)" } }).catch(() => null);
  if (!res?.ok) return "";
  return (await res.text())
    .slice(0, 600000)
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12000);
}

// Checker Agent proposes claims with a quote from the product page; code decides.
// A claim counts as supported only if its quote really appears on the page.
async function checkClaims(db, { headline, body, pageText, image_uri }) {
  const out = await db.integrations.Core.InvokeLLM({
    prompt: `You are a claims checker. Compare an ad with its product page.
AD HEADLINE: ${headline}
AD BODY: ${body}
${image_uri ? "The ad image is attached. Include claims written in the image too." : ""}
PRODUCT PAGE TEXT:
"""${pageText}"""
List every factual product claim the ad makes (features, numbers, guarantees, prices, awards, materials). Skip pure opinion and slogans. For each claim, copy into "evidence" one short exact quote (5 to 25 words, copied word for word) from the product page text that backs it. If nothing on the page backs the claim, set evidence to an empty string.`,
    ...(image_uri ? { file_urls: [image_uri] } : {}),
    response_json_schema: {
      type: "object",
      properties: {
        claims: { type: "array", items: { type: "object", properties: { text: { type: "string" }, evidence: { type: "string" } }, required: ["text", "evidence"] } },
      },
      required: ["claims"],
    },
  });
  return (out.claims ?? [])
    .slice(0, 12)
    .map((c) => {
      const evidence = String(c.evidence ?? "").trim().slice(0, 300);
      const ok = quoteOnPage(evidence, pageText);
      return { text: String(c.text ?? "").trim().slice(0, 200), status: ok ? "supported" : "unsupported", evidence: ok ? evidence : "" };
    })
    .filter((c) => c.text);
}

export const saveAd = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      brand_name: z.string().trim().min(1).max(80),
      headline: z.string().trim().min(3).max(200),
      body: z.string().trim().min(3).max(1500),
      product_url: z.string().trim().url().max(4000).regex(/^https?:\/\//i),
      product_page_text: z.string().max(20000).optional(),
      image_uri: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const pub = await currentPublication(db);
    if (!pub) return { error: "Set up the publication first." };
    const pageText = data.product_page_text?.trim().slice(0, 12000) || (await fetchPageText(data.product_url));
    if (pageText.length < 200) return { error: "We couldn't read that product page. Paste the page's text into the box below and try again." };
    const claims = await checkClaims(db, { ...data, pageText });
    const ad = await db.entities.Ad.create({ ...data, publication_id: pub.id, product_page_text: pageText });
    if (claims.length) await db.entities.Claim.bulkCreate(claims.map((c) => ({ ...c, ad_id: ad.id, stage: "original" })));
    return { ad_id: ad.id, flagged: claims.filter((c) => c.status === "unsupported").length };
  });

// Creative Agent. It only ever receives complaints from the training half of the crowd.
export const rewriteAd = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ ad_id: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const ad = await db.entities.Ad.get(data.ad_id);
    const run = rows(await db.entities.Run.filter({ ad_id: ad.id, kind: "original", status: "complete" }, { sort: "-created_date", limit: 1 }))[0];
    if (!run) return { error: "Test the original ad on the crowd first." };
    const [complaintRows, claimRows] = await Promise.all([
      db.entities.Reaction.filter({ run_id: run.id, half: "train", verdict: { $in: ["SCROLL", "ROAST"] } }, { limit: 50 }),
      db.entities.Claim.filter({ ad_id: ad.id, stage: "original", status: "unsupported" }, { limit: 20 }),
    ]);
    const complaints = rows(complaintRows);
    if (!complaints.length) return { error: "The training half of the crowd had no complaints, so there is nothing to fix." };
    const flagged = rows(claimRows).map((c) => c.text);

    let feedback = "";
    let draft;
    let bad = [];
    let claims = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      draft = await db.integrations.Core.InvokeLLM({
        prompt: `You are the Creative Agent. Rewrite this ad so it answers reader complaints.
ORIGINAL HEADLINE: ${ad.headline}
ORIGINAL BODY: ${ad.body}
READER COMPLAINTS (the only reader feedback you get):
${complaints.map((c) => `- [${c.theme}] "${c.quote}"`).join("\n")}
PRODUCT PAGE TEXT (the only facts you may use):
"""${ad.product_page_text}"""
How to win these readers: lead with the most common complaint and answer it head-on in plain words; say exactly who the product is for and the one situation it solves; drop hype words ("premium", "ultimate", "#1", "revolutionary"); prefer one concrete number from the page over adjectives; if readers asked about price, durability, parts or warranty and the page has it, say it plainly, and if the page doesn't have it, point them to the product page instead of promising. Write like a trusted newsletter editor, not a brand.
Rules: every factual claim in your ad must be stated on the product page. Never invent a feature, number, guarantee or price to win readers over. ${flagged.length ? `These claims from the original are not on the product page and must be removed: ${flagged.join("; ")}.` : ""} ${feedback}
Headline: at most 12 words. Body: at most 60 words.`,
        response_json_schema: { type: "object", properties: { headline: { type: "string" }, body: { type: "string" } }, required: ["headline", "body"] },
      });
      draft = { headline: String(draft.headline ?? "").slice(0, 200), body: String(draft.body ?? "").slice(0, 1500) };
      claims = await checkClaims(db, { ...draft, pageText: ad.product_page_text });
      bad = claims.filter((c) => c.status === "unsupported").map((c) => c.text);
      if (!bad.length) break;
      feedback = `Your last draft made claims the product page does not support. Remove them: ${bad.join("; ")}.`;
    }

    const rewrite = await db.entities.Rewrite.create({
      ad_id: ad.id,
      run_id: run.id,
      ...draft,
      trained_on: complaints.length,
      status: bad.length ? "blocked" : "accepted",
      blocked_claims: bad,
    });
    if (claims.length) await db.entities.Claim.bulkCreate(claims.map((c) => ({ ...c, ad_id: ad.id, rewrite_id: rewrite.id, stage: "rewrite" })));
    if (bad.length) {
      await logReject(db, { publication_id: ad.publication_id, run_id: run.id, rule: "unsupported_claim", detail: `Rewrite blocked. Not on the product page: ${bad.join("; ")}`, raw: `${draft.headline} ${draft.body}` });
      return { error: "The rewrite was blocked: it added claims the product page doesn't support. Try again." };
    }
    return { rewrite_id: rewrite.id };
  });
// One-box intake: from a product link alone, read the page and draft the brand's launch ad
// (the kind a brand would send a newsletter), so the whole Gauntlet can run end to end.
export const draftAdFromPage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ product_url: z.string().trim().url().max(4000).regex(/^https?:\/\//i) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const pageText = await fetchPageText(data.product_url);
    if (pageText.length < 200) return { error: "We couldn't read that product page. Use 'Write my own ad' and paste the page text." };
    const out = await db.integrations.Core.InvokeLLM({
      prompt: `You are the brand's in-house marketer writing a sponsor ad for a parenting newsletter, based on this product page.
PRODUCT PAGE TEXT:
"""${pageText.slice(0, 8000)}"""
Write the kind of ad brands really send: confident, benefit-led, a little hype. Use the product's real name. Headline: at most 12 words. Body: 2 or 3 sentences, at most 60 words, mixing real specs from the page with the usual marketing promises brands make.
Also return the brand name.`,
      response_json_schema: {
        type: "object",
        properties: { brand_name: { type: "string" }, headline: { type: "string" }, body: { type: "string" } },
        required: ["brand_name", "headline", "body"],
      },
    });
    return {
      brand_name: String(out.brand_name ?? "").trim().slice(0, 80) || new URL(data.product_url).hostname.replace(/^www\./, ""),
      headline: String(out.headline ?? "").trim().slice(0, 200),
      body: String(out.body ?? "").trim().slice(0, 1500),
      product_page_text: pageText,
    };
  });
