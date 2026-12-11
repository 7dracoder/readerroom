import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/call";
import { addComments, importCommentsFile, loadSampleComments } from "@/lib/crowd-fns";

export default function CommentImport({ onDone }) {
  const fns = { add: useServerFn(addComments), file: useServerFn(importCommentsFile), sample: useServerFn(loadSampleComments) };
  const [source, setSource] = useState("comment");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");

  async function run(id, fn) {
    setBusy(id);
    const res = await call(fn);
    if (res) {
      setText("");
      await onDone();
    }
    setBusy("");
  }
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    run("file", async () => {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      return fns.file({ data: { file_uri, source } });
    });
  };

  return (
    <section className="space-y-3 border border-foreground bg-card p-5">
      <h2 className="font-heading text-xl font-bold">Add what your readers said</h2>
      <Select value={source} onValueChange={setSource}>
        <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="comment">Reader comments</SelectItem>
          <SelectItem value="reply_email">Reply emails</SelectItem>
          <SelectItem value="poll_answer">Poll answers</SelectItem>
        </SelectContent>
      </Select>
      <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste comments here, one per line. Leave out names and email addresses." />
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={!!busy || !text.trim()} onClick={() => run("add", () => fns.add({ data: { texts: text.split("\n").slice(0, 500), source } }))}>
          {busy === "add" ? "Adding..." : "Add pasted comments"}
        </Button>
        <Input type="file" accept=".csv,.xlsx,.json,.pdf" disabled={!!busy} onChange={onFile} className="w-64" />
        <Button variant="ghost" disabled={!!busy} onClick={() => run("sample", () => fns.sample())}>
          {busy === "sample" ? "Loading..." : "Load 54 sample comments"}
        </Button>
      </div>
      {busy === "file" && <p className="text-sm text-muted-foreground">Reading the file...</p>}
    </section>
  );
}