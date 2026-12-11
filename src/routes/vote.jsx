import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/call";
import { getOpenPoll, votePoll } from "@/lib/poll-fns";

export const Route = createFileRoute("/vote")({
  loader: () => getOpenPoll(),
  head: () => ({ meta: [{ title: "One quick question · ReaderRoom" }] }),
  component: VotePage,
});

function VotePage() {
  const poll = Route.useLoaderData();
  const vote = useServerFn(votePoll);
  const [voted, setVoted] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = poll ? `readerroom-voted-${poll.id}` : "";

  useEffect(() => {
    if (key && window.localStorage.getItem(key)) setVoted(true);
  }, [key]);

  async function pick(choice) {
    setBusy(true);
    if (await call(() => vote({ data: { poll_id: poll.id, choice } }))) {
      window.localStorage.setItem(key, "1");
      setVoted(true);
    }
    setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 px-5 py-10">
      <p className="font-heading text-xl font-bold">ReaderRoom</p>
      {!poll ? (
        <p>There is no open question right now.</p>
      ) : voted ? (
        <p className="font-heading text-3xl font-bold">Thanks. Your answer is counted.</p>
      ) : (
        <>
          <h1 className="font-heading text-3xl font-bold leading-tight">{poll.question}</h1>
          <Button disabled={busy} onClick={() => pick("A")} className="h-auto whitespace-normal py-5 text-left text-lg">{poll.option_a}</Button>
          <Button disabled={busy} onClick={() => pick("B")} variant="outline" className="h-auto whitespace-normal py-5 text-left text-lg">{poll.option_b}</Button>
          <p className="text-xs text-muted-foreground">One anonymous answer. Nothing else is collected.</p>
        </>
      )}
    </main>
  );
}