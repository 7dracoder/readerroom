import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { BRANDS } from "@/lib/brands";
import { checkBid, readerValue } from "@/lib/firewall";
import { PERSONAS, samplePublication, sampleReviews, sampleBloc, sampleRequests } from "@/lib/sample-data.server";

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number(n) || 0));
const r2 = (n) => Math.round(n * 100) / 100;

// Editor-only handlers: checks the caller is an admin, then returns the service-role client.
function editorDb(context) {
  if (context.user?.role !== "admin") throw Object.assign(new Error("Editors only"), { status: 403 });
  return context.getBase44().asServiceRole;
}

async function currentBloc(db) {
  return rows(await db.entities.Bloc.filter({}, { sort: "-created_date", limit: 1 }))[0] ?? null;
}

async function reviewFor(db, bloc, brand) {
  return rows(await db.entities.Review.filter({ publication_id: bloc.publication_id, product_name: brand.product_name }))[0] ?? null;
}

// Public: everything the reader page shows.
export const getPublicBloc = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const b = context.getBase44();
  const bloc = await currentBloc(b);
  if (!bloc) return { bloc: null };
  const [publication, reviewRows, mentions] = await Promise.all([
    b.entities.Publication.get(bloc.publication_id),
    b.entities.Review.filter({ publication_id: bloc.publication_id, category: bloc.category }, { sort: "-rating", limit: 50 }),
    b.asServiceRole.entities.ReaderRequest.aggregate({ query: { bloc_id: bloc.id }, groupBy: "product_mention" }),
  ]);
  const reviews = rows(reviewRows);
  const known = new Set(reviews.map((r) => r.product_name.toLowerCase()));
  // Only models several readers asked about, so one visitor can't put arbitrary text on the page.
  const untested = (mentions.rows ?? [])
    .filter((m) => m.product_mention && m.count >= 3 && !known.has(m.product_mention.toLowerCase()))
    .slice(0, 5)
    .map((m) => ({ name: m.product_mention, count: m.count }));
  return { bloc, publication, reviews, untested };
});

// Public on purpose: any reader can join the bloc without an account.
export const submitRequest = createServerFn({ method: "POST" })
  .validator(
    z.object({
      need: z.string().trim().min(5).max(300),
      max_budget: z.number().min(0).max(100000).optional(),
      product_mention: z.string().trim().max(80).optional(),
      source: z.enum(["reader", "reader_agent"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const db = context.getBase44().asServiceRole;
    const bloc = await currentBloc(db);
    if (!bloc || bloc.status !== "pooling") return { error: "This bloc is not taking new requests right now." };
    await db.entities.ReaderRequest.create({ source: "reader", ...data, bloc_id: bloc.id });
    const demand_count = await db.entities.ReaderRequest.count({ bloc_id: bloc.id });
    await db.entities.Bloc.update(bloc.id, { demand_count });
    return { demand_count };
  });

// Reader Agent: writes realistic reader requests, which the room then submits one by one.
export const generateReaderRequests = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = editorDb(context);
    const bloc = await currentBloc(db);
    if (!bloc || bloc.status !== "pooling") return { error: "The bloc is not pooling demand right now." };
    const res = await db.integrations.Core.InvokeLLM({
      prompt: `You simulate newsletter readers for a demo. Write 25 different, realistic purchase requests from city parents for this buying bloc: "${bloc.title}". Each is one first-person sentence about what they need and why (stairs, small flat, transit, weather, height, newborn, twins and so on), with a budget in dollars between 200 and 400.`,
      response_json_schema: {
        type: "object",
        properties: {
          requests: {
            type: "array",
            items: { type: "object", properties: { need: { type: "string" }, max_budget: { type: "number" } }, required: ["need", "max_budget"] },
          },
        },
        required: ["requests"],
      },
    });
    const requests = (res.requests ?? [])
      .slice(0, 25)
      .map((r) => ({ need: String(r.need ?? "").trim().slice(0, 300), max_budget: clamp(r.max_budget, 0, 100000) }))
      .filter((r) => r.need.length >= 5);
    return { requests };
  });

export const openRoom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = editorDb(context);
    const bloc = await currentBloc(db);
    if (!bloc || bloc.status !== "pooling") return { error: "There is no pooling bloc to open." };
    if (bloc.demand_count < bloc.demand_threshold) {
      return { error: `Only ${bloc.demand_count} of ${bloc.demand_threshold} readers so far. The bloc waits, or you can offer individual deals.` };
    }
    await db.entities.Bloc.update(bloc.id, { status: "negotiating" });
    return { ok: true };
  });

export const offerIndividualDeals = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = editorDb(context);
    const bloc = await currentBloc(db);
    if (!bloc || bloc.status !== "pooling") return { error: "There is no pooling bloc." };
    await db.entities.Bloc.update(bloc.id, { status: "individual" });
    return { ok: true };
  });

const describe = (b) =>
  `${b.discount_percent}% off, perks: ${(b.perks ?? []).join(", ") || "none"}, ${b.warranty_months} month warranty`;

// One brand Sales Agent writes a bid; the firewall then decides in code whether it stands.
export const brandBid = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ brand_key: z.enum(["A", "B", "C"]) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const bloc = await currentBloc(db);
    if (bloc?.status !== "negotiating") return { error: "The negotiation room is not open." };
    const brand = BRANDS.find((b) => b.key === data.brand_key);
    const [publication, review, bidRows] = await Promise.all([
      db.entities.Publication.get(bloc.publication_id),
      reviewFor(db, bloc, brand),
      db.entities.Bid.filter({ bloc_id: bloc.id }),
    ]);
    const bids = rows(bidRows);
    const mine = bids.filter((b) => b.brand_key === brand.key).sort((a, b) => b.round - a.round);
    if (mine.length >= 4) return { error: `${brand.name} has used all four rounds.` };
    const last = mine[0];
    const rivals = bids.filter((b) => b.brand_key !== brand.key && b.status === "valid");

    const out = await db.integrations.Core.InvokeLLM({
      prompt: `You are the AI sales agent for the brand ${brand.name}, bidding in a live negotiation room run by the newsletter "${publication.name}".
The newsletter represents a bloc of ${bloc.demand_count} readers who want to buy within ${bloc.window_days} days: "${bloc.title}".
Your product: ${brand.product_name}, current list price $${review?.list_price ?? "unknown"}.
House rules stated by the newsletter: bids are ranked only by value to readers (discount, free accessories, warranty length). Commission to the publisher is capped at ${publication.commission_cap_percent}% and never affects ranking. A placement fee is a flat dollar amount.
Your stance: ${PERSONAS[brand.key]}
${last ? `Your previous bid (round ${last.round}): ${describe(last)}, ${last.commission_percent}% commission. Outcome: ${last.status}. ${last.rejection_reason ?? ""}` : "This is your opening bid."}
${rivals.length ? `Competing live offers: ${rivals.map((r) => `${r.brand}: ${describe(r)}`).join(" | ")}` : "No competing offers are visible yet."}
Return your bid. discount_percent is a number from 0 to 60. perks is a list of up to 3 short free accessories. warranty_months is a whole number. commission_percent is a number. placement_fee is in dollars. message is one or two sentences said to the room in first person.`,
      response_json_schema: {
        type: "object",
        properties: {
          discount_percent: { type: "number" },
          perks: { type: "array", items: { type: "string" } },
          warranty_months: { type: "number" },
          commission_percent: { type: "number" },
          placement_fee: { type: "number" },
          message: { type: "string" },
        },
        required: ["discount_percent", "perks", "warranty_months", "commission_percent", "placement_fee", "message"],
      },
    });

    const bid = {
      bloc_id: bloc.id,
      brand_key: brand.key,
      brand: brand.name,
      product_name: brand.product_name,
      round: mine.length + 1,
      list_price: review?.list_price ?? 0,
      discount_percent: Math.round(clamp(out.discount_percent, 0, 60)),
      perks: (out.perks ?? []).slice(0, 3).map((p) => String(p).slice(0, 60)),
      warranty_months: Math.round(clamp(out.warranty_months, 0, 120)),
      commission_percent: r2(clamp(out.commission_percent, 0, 50)),
      placement_fee: Math.round(clamp(out.placement_fee, 0, 20000)),
      message: String(out.message ?? "").slice(0, 400),
    };
    bid.reader_value = readerValue(bid);
    const verdict = checkBid({ bid, review, publication });

    if (verdict.status === "valid") {
      const old = mine.filter((b) => b.status === "valid" || b.status === "requote_required");
      await Promise.all(old.map((b) => db.entities.Bid.update(b.id, { status: "superseded" })));
    }
    const saved = await db.entities.Bid.create({
      ...bid,
      status: verdict.status,
      rejection_rule: verdict.rule,
      rejection_reason: verdict.reason,
      review_quote: verdict.quote,
    });
    if (verdict.status !== "valid") {
      await db.entities.FirewallEvent.create({
        bloc_id: bloc.id,
        bid_id: saved.id,
        brand: brand.name,
        product_name: brand.product_name,
        rule: verdict.rule,
        review_rating: review?.rating,
        review_quote: verdict.quote,
        detail: `Round ${bid.round}: offered ${bid.commission_percent}% commission and a $${bid.placement_fee} placement fee. ${verdict.reason}`,
      });
    }
    return { bid: saved };
  });

// Demo control: the product's price moves mid-negotiation, so the brand's live bid goes stale.
export const simulatePriceChange = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ brand_key: z.enum(["A", "B", "C"]) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const bloc = await currentBloc(db);
    if (bloc?.status !== "negotiating") return { error: "The negotiation room is not open." };
    const brand = BRANDS.find((b) => b.key === data.brand_key);
    const review = await reviewFor(db, bloc, brand);
    if (!review) return { error: "This product has no review record." };
    const list_price = Math.round(review.list_price * 1.06);
    await db.entities.Review.update(review.id, { list_price });
    const live = rows(await db.entities.Bid.filter({ bloc_id: bloc.id, brand_key: brand.key, status: "valid" }));
    const reason = `Price moved from $${review.list_price} to $${list_price} mid-negotiation. ${brand.name} must re-quote.`;
    await Promise.all(
      live.map((b) => db.entities.Bid.update(b.id, { status: "requote_required", rejection_rule: "stale_quote", rejection_reason: reason })),
    );
    await db.entities.FirewallEvent.create({ bloc_id: bloc.id, brand: brand.name, product_name: brand.product_name, rule: "stale_quote", detail: reason });
    return { ok: true };
  });

// Human sign-off. The firewall runs again here: a bid that fails it cannot win, whatever the screen showed.
export const approveDeal = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ bid_id: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const bloc = await currentBloc(db);
    if (bloc?.status !== "negotiating") return { error: "There is no open negotiation to approve." };
    const bid = await db.entities.Bid.get(data.bid_id);
    if (bid.bloc_id !== bloc.id) return { error: "That bid belongs to another bloc." };
    const brand = BRANDS.find((b) => b.key === bid.brand_key);
    const [publication, review] = await Promise.all([db.entities.Publication.get(bloc.publication_id), reviewFor(db, bloc, brand)]);
    const verdict = bid.status === "valid" ? checkBid({ bid, review, publication }) : { status: bid.status, reason: bid.rejection_reason };
    if (verdict.status !== "valid") return { error: `This bid cannot win. ${verdict.reason ?? ""}` };

    const deal_price = r2(bid.list_price * (1 - bid.discount_percent / 100));
    const projected_buyers = Math.round(bloc.demand_count * publication.expected_redemption_rate);
    const commission_amount = r2((deal_price * projected_buyers * bid.commission_percent) / 100);
    const platform_fee = r2(((commission_amount + bid.placement_fee) * publication.platform_fee_percent) / 100);
    const code = `BLOC-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    const deal = await db.entities.Deal.create({
      bloc_id: bloc.id,
      bloc_title: bloc.title,
      bid_id: bid.id,
      brand: bid.brand,
      product_name: bid.product_name,
      code,
      list_price: bid.list_price,
      deal_price,
      discount_percent: bid.discount_percent,
      perks: bid.perks,
      warranty_months: bid.warranty_months,
      demand_count: bloc.demand_count,
      projected_buyers,
      reader_savings_total: r2((bid.list_price - deal_price) * projected_buyers),
      commission_percent: bid.commission_percent,
      commission_amount,
      placement_fee: bid.placement_fee,
      platform_fee,
      publisher_net: r2(commission_amount + bid.placement_fee - platform_fee),
      approved_by: context.user.full_name,
    });
    await Promise.all([
      db.entities.Bid.update(bid.id, { status: "won" }),
      db.entities.Bloc.update(bloc.id, {
        status: "closed",
        deal_code: code,
        deal_product: bid.product_name,
        deal_brand: bid.brand,
        deal_list_price: bid.list_price,
        deal_price,
        deal_perks: bid.perks,
        deal_warranty_months: bid.warranty_months,
        disclosure: `Negotiated deal: ${publication.name} bargained with ${bid.brand} on behalf of ${bloc.demand_count} readers. ${publication.name} earns a commission on purchases with this code. Only products it reviewed and rated ${publication.rating_threshold}/5 or higher could win.`,
      }),
    ]);
    return { deal };
  });

// Wipes every record and loads the sample publication, reviews, bloc and 187 reader requests.
export const resetDemo = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const db = editorDb(context);
    for (const name of ["Deal", "FirewallEvent", "Bid", "ReaderRequest", "Bloc", "Review", "Publication"]) {
      await db.entities[name].deleteMany({});
    }
    const publication = await db.entities.Publication.create(samplePublication);
    await db.entities.Review.bulkCreate(sampleReviews(publication.id));
    const bloc = await db.entities.Bloc.create(sampleBloc(publication.id));
    await db.entities.ReaderRequest.bulkCreate(sampleRequests(bloc.id));
    return { ok: true };
  });