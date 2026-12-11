import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { call } from "@/lib/call";
import { checkClip, makeClip } from "@/lib/clip-fns";
import { rows } from "@/lib/rows";

// Talking videos for one run, keyed by reaction id. Asks VEED for progress while any clip is rendering.
export default function useClips(runId) {
  const make = useServerFn(makeClip);
  const check = useServerFn(checkClip);
  const [clips, setClips] = useState({});
  const [starting, setStarting] = useState({});
  const put = (clip) => clip?.id && setClips((all) => ({ ...all, [clip.reaction_id]: clip }));

  useEffect(() => {
    setClips({});
    if (!runId) return;
    let on = true;
    base44.entities.Clip.filter({ run_id: runId }, { limit: 50 }).then(
      (r) => on && setClips(Object.fromEntries(rows(r).map((c) => [c.reaction_id, c]))),
    );
    return () => {
      on = false;
    };
  }, [runId]);

  const rendering = Object.values(clips).filter((c) => c.status === "rendering").map((c) => c.id).join(",");
  useEffect(() => {
    if (!rendering) return;
    // Every 10 seconds, the interval VEED asks for.
    const timer = setInterval(() => rendering.split(",").forEach((clip_id) => check({ data: { clip_id } }).then(put)), 10000);
    return () => clearInterval(timer);
  }, [rendering, check]);

  async function start(reaction_id) {
    setStarting((s) => ({ ...s, [reaction_id]: true }));
    put(await call(() => make({ data: { reaction_id } })));
    setStarting((s) => ({ ...s, [reaction_id]: false }));
  }

  return { clips, starting, start };
}