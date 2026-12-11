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
          className="flex-1 resize-none rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
        />
        <button type="submit" disabled={busy || !text.trim()} className="flex items-center justify-center rounded-lg bg-neutral-900 px-3 text-white disabled:opacity-40" aria-label="Post to the room">
          <Send className="h-4 w-4" />
        </button>
      </div>
      <p className="truncate font-mono text-[10px] text-neutral-400" title={FORMAT_EXAMPLE}>
        {result ? `${result.accepted} accepted, ${result.rejected} blocked by the Guardian` : FORMAT_EXAMPLE}
      </p>
    </form>
  );
}
