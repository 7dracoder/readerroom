import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import ReaderPage from "@/components/reader/ReaderPage";
import { getPublicBloc, submitRequest } from "@/lib/server-fns";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ReaderBloc" },
      { name: "description", content: "Readers pool what they want to buy, and their newsletter negotiates with brands on their behalf." },
    ],
  }),
  loader: () => getPublicBloc(),
  component: Home,
});

function Home() {
  const data = Route.useLoaderData();
  const submit = useServerFn(submitRequest);
  const [bloc, setBloc] = useState(data.bloc);

  useEffect(() => setBloc(data.bloc), [data.bloc]);
  useEffect(() => {
    let unsubscribe;
    let gone = false;
    import("@/api/base44Client").then(({ base44 }) => {
      if (gone) return;
      unsubscribe = base44.entities.Bloc.subscribe((ev) => {
        if (ev.type !== "delete") setBloc((b) => (b && ev.id === b.id ? { ...b, ...ev.data } : b));
      });
    });
    return () => {
      gone = true;
      unsubscribe?.();
    };
  }, []);

  if (!bloc) {
    return (
      <main className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-heading text-4xl font-bold">ReaderBloc</h1>
        <p className="mt-3 text-muted-foreground">No buying bloc is open yet.</p>
        <Link to="/room" className="mt-6 inline-block underline underline-offset-4">Editors: set up the first bloc</Link>
      </main>
    );
  }

  async function onSubmit(values) {
    const res = await submit({ data: values });
    if (res.demand_count) setBloc((b) => ({ ...b, demand_count: res.demand_count }));
    return res;
  }

  return <ReaderPage bloc={bloc} publication={data.publication} reviews={data.reviews} untested={data.untested} onSubmit={onSubmit} />;
}