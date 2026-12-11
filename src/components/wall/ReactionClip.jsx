import { Loader2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";

// Under a reaction: the button that makes its talking video, the progress line, or the finished video.
export default function ReactionClip({ clip, starting, onMake }) {
  if (clip?.status === "ready" && new Date(clip.expires_at) > new Date())
    return (
      <figure className="mt-3">
        <video
          src={clip.video_url}
          poster={clip.image_url}
          controls
          playsInline
          preload="metadata"
          aria-label={`${clip.persona_name} saying this reaction`}
          className="w-full bg-foreground"
        />
        <figcaption className="mt-1 text-xs text-muted-foreground">AI-generated video of an AI reader, made with VEED. Not a real person.</figcaption>
      </figure>
    );
  if (starting || clip?.status === "rendering")
    return (
      <p className="mt-3 flex items-center gap-2 text-xs">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        {starting ? "Drawing the reader and recording the line..." : "VEED is rendering the video. This takes a minute or two."}
      </p>
    );
  return (
    <div className="mt-3">
      {clip?.status === "failed" && (
        <p className="mb-2 text-xs">
          <span className="font-semibold">The video didn't render.</span> {clip.error}
        </p>
      )}
      <Button size="sm" variant="outline" onClick={onMake}>
        <Video className="h-4 w-4" />
        {clip ? "Make the video again" : "Make a talking video"}
      </Button>
    </div>
  );
}