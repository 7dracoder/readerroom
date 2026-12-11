import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { call } from "@/lib/call";
import { updatePersona } from "@/lib/crowd-fns";

export default function PersonaCard({ persona, comments, onSaved }) {
  const save = useServerFn(updatePersona);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    if (await call(() => save({ data: { id: persona.id, ...edit } }))) {
      setEdit(null);
      await onSaved();
    }
    setBusy(false);
  }

  return (
    <li className="border-t border-border py-3">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full text-left" aria-expanded={open}>
        <span className="font-semibold">{persona.name}</span>
        <span className="ml-2 font-mono text-xs uppercase text-muted-foreground">{persona.half === "holdout" ? "jury" : "training"}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{persona.situation}</span>
        <span className="mt-1 block text-xs underline underline-offset-4">{open ? "Hide" : "Show"} the {comments.length} real comments behind {persona.name}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {comments.map((c) => (
            <blockquote key={c.id} className="border-l-4 border-primary bg-background p-2 text-sm">
              <span className="font-heading italic">"{c.text}"</span>
              <span className="ml-2 font-mono text-xs text-muted-foreground">comment#{c.ref}</span>
            </blockquote>
          ))}
          {edit ? (
            <form onSubmit={submit} className="space-y-2">
              <Input required maxLength={40} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-label="Reader name" />
              <Input maxLength={300} value={edit.situation} onChange={(e) => setEdit({ ...edit, situation: e.target.value })} aria-label="Situation" />
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
              </div>
            </form>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setEdit({ name: persona.name, situation: persona.situation ?? "" })}>Edit this reader</Button>
          )}
        </div>
      )}
    </li>
  );
}