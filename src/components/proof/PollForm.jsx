import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { call } from "@/lib/call";
import { createPoll } from "@/lib/poll-fns";

export default function PollForm({ onCreated }) {
  const create = useServerFn(createPoll);
  const [form, setForm] = useState({ question: "Which of these two headlines would you click?", option_a: "", option_b: "" });
  const [busy, setBusy] = useState(false);
  const field = (k) => ({ id: k, required: true, maxLength: 200, value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    if (await call(() => create({ data: form }), "The crowd has answered. The poll is open.")) await onCreated();
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4 border border-foreground bg-card p-5">
      <h2 className="font-heading text-xl font-bold">Ask the crowd and real people the same question</h2>
      <div className="space-y-1.5"><Label htmlFor="question">Question</Label><Input minLength={5} {...field("question")} /></div>
      <div className="space-y-1.5"><Label htmlFor="option_a">Option A</Label><Input {...field("option_a")} /></div>
      <div className="space-y-1.5"><Label htmlFor="option_b">Option B</Label><Input {...field("option_b")} /></div>
      <Button type="submit" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {busy ? "Asking the crowd..." : "Ask the crowd and open the poll"}
      </Button>
      <p className="text-xs text-muted-foreground">Starting a new poll closes the current one.</p>
    </form>
  );
}