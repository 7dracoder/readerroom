import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { currentPublication, editorDb, rows } from "@/lib/db.server";

// Asks the whole AI crowd one question, then opens the same question to real people.
export const createPoll = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ question: z.string().trim().min(5).max(200), option_a: z.string().trim().min(1).max(200), option_b: z.string().trim().min(1).max(200) }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const pub = await currentPublication(db);
    if (!pub) return { error: "Set up the publication first." };
    const personas = rows(await db.entities.Persona.filter({ publication_id: pub.id }, { limit: 50 }));
    if (!personas.length) return { error: "Build the reader crowd first." };
    const refs = personas.flatMap((p) => p.comment_refs ?? []);
    const comments = rows(await db.entities.Comment.filter({ publication_id: pub.id, ref: { $in: refs } }, { limit: 200 }));
    const out = await db.integrations.Core.InvokeLLM({
      prompt: `These are AI readers of a newsletter, each built from real reader comments:
${personas.map((p) => `${p.name}: ${p.situation} ${comments.filter((c) => p.comment_refs.includes(c.ref)).map((c) => `"${c.text}"`).join(" ")}`).join("\n")}

Question: ${data.question}
A: ${data.option_a}
B: ${data.option_b}
For each reader, answer as that person honestly would. Return one pick per reader with their exact name and choice "A" or "B".`,
      response_json_schema: {
        type: "object",
        properties: { picks: { type: "array", items: { type: "object", properties: { name: { type: "string" }, choice: { type: "string", enum: ["A", "B"] } }, required: ["name", "choice"] } } },
        required: ["picks"],
      },
    });
    // Count one pick per real crowd member; anything else is ignored.
    const picks = new Map();
    for (const p of out.picks ?? []) {
      const persona = personas.find((x) => x.name.toLowerCase() === String(p.name).toLowerCase());
      if (persona && (p.choice === "A" || p.choice === "B")) picks.set(persona.id, p.choice);
    }
    if (!picks.size) return { error: "The crowd didn't answer. Try again." };
    const a = [...picks.values()].filter((c) => c === "A").length;
    await db.entities.Poll.updateMany({ publication_id: pub.id, status: "open" }, { $set: { status: "closed" } });
    await db.entities.Poll.create({
      ...data,
      publication_id: pub.id,
      crowd_percent_a: Math.round((a / picks.size) * 100),
      crowd_size: picks.size,
      votes_a: 0,
      votes_b: 0,
      status: "open",
    });
    return { ok: true };
  });

// Public on purpose: real people vote without an account. Returns only the question and options.
export const getOpenPoll = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const db = context.getBase44().asServiceRole;
  const poll = rows(await db.entities.Poll.filter({ status: "open" }, { sort: "-created_date", limit: 1 }))[0];
  return poll ? { id: poll.id, question: poll.question, option_a: poll.option_a, option_b: poll.option_b } : null;
});

export const votePoll = createServerFn({ method: "POST" })
  .validator(z.object({ poll_id: z.string().min(1).max(64), choice: z.enum(["A", "B"]) }))
  .handler(async ({ data, context }) => {
    const db = context.getBase44().asServiceRole;
    const poll = await db.entities.Poll.get(data.poll_id).catch(() => null);
    if (poll?.status !== "open") return { error: "This poll is closed." };
    await db.entities.Poll.updateMany({ id: poll.id, status: "open" }, { $inc: { [data.choice === "A" ? "votes_a" : "votes_b"]: 1 } });
    return { ok: true };
  });