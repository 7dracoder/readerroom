import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { rows } from "@/lib/rows";

const EMPTY = { reactions: [], rejected: [] };

// Reactions and thrown-out messages for one run, updated live as they are saved.
export default function useWall(runId) {
  const [wall, setWall] = useState(EMPTY);
  useEffect(() => {
    if (!runId) return setWall(EMPTY);
    let on = true;
    const E = base44.entities;
    Promise.all([
      E.Reaction.filter({ run_id: runId }, { sort: "created_date", limit: 50 }),
      E.RejectedEvent.filter({ run_id: runId }, { sort: "created_date", limit: 50 }),
    ]).then(([a, b]) => on && setWall({ reactions: rows(a), rejected: rows(b) }));
    const add = (key) => (ev) => {
      if (ev.type !== "create" || ev.data?.run_id !== runId) return;
      setWall((w) => (w[key].some((x) => x.id === ev.id) ? w : { ...w, [key]: [...w[key], { ...ev.data, id: ev.id }] }));
    };
    const unsubs = [E.Reaction.subscribe(add("reactions")), E.RejectedEvent.subscribe(add("rejected"))];
    return () => {
      on = false;
      unsubs.forEach((u) => u());
    };
  }, [runId]);
  return wall;
}