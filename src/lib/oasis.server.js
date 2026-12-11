import { secrets } from "base44:runtime";

// Oasis REST (https://joinoasis.com/docs/api). The crowd agent sits in one Oasis room;
// we post the crowd prompt there, wake the agent by mention, and read its REACTION lines back.
// Secrets: OASIS_API_KEY, OASIS_ROOM_ID, OASIS_CROWD_AGENT_ID.
const BASE = "https://api.joinoasis.com/api/v1";
const get = (k) => secrets.get(k) || "";

export const oasisReady = () => Boolean(get("OASIS_API_KEY") && get("OASIS_ROOM_ID") && get("OASIS_CROWD_AGENT_ID"));

async function oasis(path, init = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { "X-API-Key": get("OASIS_API_KEY"), "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Oasis ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

const msgText = (m) => String(m?.content ?? m?.text ?? m?.body ?? "");
const msgTime = (m) => new Date(m?.sent_at ?? m?.created_at ?? m?.timestamp ?? 0).getTime();

// Returns this segment's REACTION lines from the crowd agent, or [] on timeout (caller falls back to Safe mode).
export async function askOasisCrowd(prompt, names, { timeoutMs = 40000 } = {}) {
  if (!oasisReady()) return [];
  const room = get("OASIS_ROOM_ID");
  const agent = get("OASIS_CROWD_AGENT_ID");
  const mine = new Set(names.map((n) => n.toLowerCase()));
  const posted = await oasis(`/rooms/${room}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: prompt, mentions: [agent], idempotency_key: crypto.randomUUID() }),
  });
  const since = msgTime(posted) || Date.now() - 5000;
  const end = Date.now() + timeoutMs;
  let first = true;
  while (Date.now() < end) {
    await new Promise((r) => setTimeout(r, 3000));
    const page = await oasis(`/rooms/${room}/messages?limit=30`);
    const list = page.messages ?? page.data ?? (Array.isArray(page) ? page : []);
    if (first) {
      // Field-name check: shows up in the Base44 server logs on the first poll.
      console.log("[oasis] sample message:", JSON.stringify(list[0] ?? null).slice(0, 400));
      first = false;
    }
    const lines = list
      .filter((m) => m.id !== posted.id && (!msgTime(m) || msgTime(m) >= since))
      .flatMap((m) => msgText(m).split("\n"))
      .map((l) => l.trim().replace(/^[-*>\s]+/, ""))
      .filter((l) => /^REACTION\s*\|/i.test(l))
      // The 4 segments post in parallel to one room: keep only this segment's readers.
      .filter((l) => mine.has((l.split("|")[1] ?? "").trim().toLowerCase()));
    if (lines.length >= names.length) return lines;
    if (lines.length && Date.now() > end - timeoutMs / 2) return lines;
  }
  return [];
}

// Mirrors a human's room message into the Oasis room (no mention, so no agent is woken).
// Best-effort: the in-app gate has already judged the message.
export async function mirrorToOasis(text) {
  if (!oasisReady()) return;
  await oasis(`/rooms/${get("OASIS_ROOM_ID")}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: `[human in the room] ${text}`.slice(0, 4000) }),
  }).catch((e) => console.error("[oasis] mirror", e));
}
