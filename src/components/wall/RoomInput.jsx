import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/call";
import { FORMAT_EXAMPLE } from "@/lib/room-protocol";
import { postToRoom } from "@/lib/run-fns";

// Lets a human paste room messages. They go through the same checks as the agents' messages.
export default function RoomInput({ runId }) {
  const post = useServerFn(postToRoom);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const res = await call(() => post({ data: { run_id: runId, text } }));
    if (res) {
      setResult(res);
      setText("");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-foreground bg-card p-4">
      <h2 className="font-heading text-lg font-bold">Post to the room</h2>
      <p className="break-words font-mono text-xs text-muted-foreground">{FORMAT_EXAMPLE}</p>
      <Textarea rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="One message per line. Try one with a made-up comment number." />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" disabled={busy || !text.trim()}>{busy ? "Checking..." : "Post"}</Button>
        {result && <p className="text-sm">{result.accepted} accepted, {result.rejected} thrown out.</p>}
      </div>
    </form>
  );
}