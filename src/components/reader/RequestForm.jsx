import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function RequestForm({ onSubmit, open }) {
  const [need, setNeed] = useState("");
  const [budget, setBudget] = useState("");
  const [mention, setMention] = useState("");
  const [state, setState] = useState({ sending: false, error: "", done: false });

  async function submit(e) {
    e.preventDefault();
    setState({ sending: true, error: "", done: false });
    try {
      const res = await onSubmit({
        need,
        max_budget: budget ? Number(budget) : undefined,
        product_mention: mention.trim() || undefined,
      });
      if (res?.error) return setState({ sending: false, error: res.error, done: false });
      setNeed("");
      setBudget("");
      setMention("");
      setState({ sending: false, error: "", done: true });
    } catch (err) {
      setState({ sending: false, error: err.message || "Could not send your request.", done: false });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 border border-foreground bg-card p-5">
      <div>
        <h2 className="font-heading text-xl font-bold">Tell our agent what you need</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Good things cost less together. Your request joins the bloc, and the more of us ask, the better the deal we can get.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="need">What are you looking for?</Label>
        <Textarea
          id="need"
          required
          minLength={5}
          maxLength={300}
          value={need}
          onChange={(e) => setNeed(e.target.value)}
          placeholder="A stroller that fits a fourth-floor walk-up"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="budget">Budget ($)</Label>
          <Input id="budget" type="number" min="0" max="100000" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="400" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mention">A model you are eyeing (optional)</Label>
          <Input id="mention" maxLength={80} value={mention} onChange={(e) => setMention(e.target.value)} />
        </div>
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.done && <p className="text-sm text-emerald-700">You are in the bloc. The code will appear on this page when the deal closes.</p>}
      <Button type="submit" disabled={!open || !onSubmit || state.sending} className="w-full">
        {state.sending ? "Joining..." : open ? "Join the bloc" : "This bloc is closed to new requests"}
      </Button>
    </form>
  );
}