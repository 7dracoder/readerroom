import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { editorDb, rows } from "@/lib/db.server";
import { MEDIA_SECONDS, getTalkingVideo, submitTalkingVideo, veedKey } from "@/lib/veed.server";

const ID = z.string().min(1).max(64);

// Turns one reaction into a talking video: an illustrated portrait of the AI reader and the
// quote as speech, lip-synced by VEED. Every render costs money, so a reaction gets one clip.
export const makeClip = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ reaction_id: ID }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    if (!veedKey()) return { error: "VEED isn't connected yet. Save the VEED API key in the app's secrets, then try again." };
    const reaction = await db.entities.Reaction.get(data.reaction_id);
    const old = rows(await db.entities.Clip.filter({ reaction_id: reaction.id }, { sort: "-created_date", limit: 1 }))[0];
    if (old?.status === "rendering" || (old?.status === "ready" && new Date(old.expires_at) > new Date())) return old;

    // A reader keeps the same face across clips, and a retry keeps the line already recorded.
    const Core = db.integrations.Core;
    const drawn = old ?? rows(await db.entities.Clip.filter({ persona_id: reaction.persona_id }, { sort: "-created_date", limit: 1 }))[0];
    const [image_url, audio_url] = await Promise.all([
      drawn?.image_url ||
        Core.GenerateImage({
          prompt: `Head-and-shoulders portrait of ${reaction.persona_name}, an invented reader of a newsletter, from its "${reaction.segment_name}" reader group. Flat editorial illustration, clearly a drawing and not a photo. Facing the camera straight on, the whole face visible and evenly lit, mouth closed, calm expression, nothing covering the face. Plain warm off-white background. No text, no logos.`,
        }).then((r) => r.url),
      old?.audio_url || Core.GenerateSpeech({ text: reaction.quote.slice(0, 300) }).then((r) => r.url),
    ]);

    const sent = await submitTalkingVideo({ image_url, audio_url });
    const fields = {
      run_id: reaction.run_id,
      reaction_id: reaction.id,
      persona_id: reaction.persona_id,
      persona_name: reaction.persona_name,
      image_url,
      audio_url,
      ...(sent.ok
        ? { status: "rendering", job_id: sent.job.job_id, error: "", expires_at: new Date(Date.now() + MEDIA_SECONDS * 1000).toISOString() }
        : { status: "failed", error: sent.message }),
    };
    if (!old) return db.entities.Clip.create(fields);
    await db.entities.Clip.update(old.id, fields);
    return { ...old, ...fields };
  });

// Asks VEED how a render is going and saves the outcome. The wall calls this while a clip renders.
export const checkClip = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ clip_id: ID }))
  .handler(async ({ data, context }) => {
    const db = editorDb(context);
    const clip = await db.entities.Clip.get(data.clip_id);
    if (clip.status !== "rendering") return clip;
    const res = await getTalkingVideo(clip.job_id);
    // Still rendering, or VEED is busy: the next poll asks again.
    if (res.status === 429 || res.status >= 500 || res.job?.status === "PROCESSING") return clip;
    const patch = !res.ok
      ? { status: "failed", error: res.message }
      : res.job.status === "COMPLETED"
        ? { status: "ready", video_url: res.job.result.video.url }
        : // A failed render can be the portrait's fault, so the next try draws a new one.
          { status: "failed", error: res.job.error?.message ?? "VEED cancelled the render.", image_url: "" };
    await db.entities.Clip.update(clip.id, patch);
    return { ...clip, ...patch };
  });