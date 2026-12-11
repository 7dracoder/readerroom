import { rows } from "@/lib/rows";

export { rows };

// Publisher-only handlers: checks the caller is an admin, then returns the service-role client.
export function editorDb(context) {
  if (context.user?.role !== "admin") throw Object.assign(new Error("Publishers only"), { status: 403 });
  return context.getBase44().asServiceRole;
}

export async function currentPublication(db) {
  return rows(await db.entities.Publication.filter({}, { sort: "-created_date", limit: 1 }))[0] ?? null;
}

export async function liveRun(db, publication_id) {
  return rows(await db.entities.Run.filter({ publication_id, status: "running" }, { limit: 1 }))[0] ?? null;
}

export const logReject = (db, event) =>
  db.entities.RejectedEvent.create({ ...event, raw: event.raw ? String(event.raw).slice(0, 500) : undefined });