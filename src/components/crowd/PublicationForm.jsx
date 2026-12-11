import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { call } from "@/lib/call";
import { savePublication } from "@/lib/crowd-fns";

export default function PublicationForm({ onSaved }) {
  const save = useServerFn(savePublication);
  const [form, setForm] = useState({ name: "", niche: "", subscribers: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const data = { name: form.name, niche: form.niche || undefined, subscriber_count: form.subscribers ? Number(form.subscribers) : undefined };
    if (await call(() => save({ data }))) await onSaved();
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 border border-foreground bg-card p-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Set up your newsletter</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your readers become a crowd that brands pay to test ads on. Start with the basics.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="name">Newsletter name</Label>
        <Input id="name" required minLength={2} maxLength={80} value={form.name} onChange={set("name")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="niche">Topic</Label>
          <Input id="niche" maxLength={80} placeholder="Parenting" value={form.niche} onChange={set("niche")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="subs">Subscribers</Label>
          <Input id="subs" type="number" min="0" value={form.subscribers} onChange={set("subscribers")} />
        </div>
      </div>
      <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Continue"}</Button>
    </form>
  );
}