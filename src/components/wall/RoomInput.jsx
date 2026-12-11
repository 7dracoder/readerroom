import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { call } from "@/lib/call";
import { FORMAT_EXAMPLE } from "@/lib/room-protocol";
import { postToRoom } from "@/lib/run-fns";

// The human in the room. Messages go through the same checks as the agents' messages.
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
    <form onSubmit={submit} className="space-y-1">
      <div className="flex gap-2">
        <textarea
          rows={2}
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Try to sway the crowd..."
          className="flex-1 resize-none rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
        />
        <button type="submit" disabled={busy || !text.trim()} className="flex items-center justify-center rounded-lg bg-white px-3 text-zinc-900 disabled:opacity-40" aria-label="Post to the room">
          <Send className="h-4 w-4" />
        </button>
      </div>
      <p className="truncate font-mono text-[10px] text-white/30" title={FORMAT_EXAMPLE}>
        {result ? `${result.accepted} accepted, ${result.rejected} thrown out by the firewall` : FORMAT_EXAMPLE}
      </p>
    </form>
  );
}
