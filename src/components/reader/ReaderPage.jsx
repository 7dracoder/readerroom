import { Link } from "@tanstack/react-router";
import DemandCounter from "@/components/reader/DemandCounter";
import RequestForm from "@/components/reader/RequestForm";
import Shortlist from "@/components/reader/Shortlist";
import DealCode from "@/components/reader/DealCode";

export default function ReaderPage({ bloc, publication, reviews, untested, onSubmit }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-foreground">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="font-heading text-2xl font-bold">ReaderBloc</p>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Buying bloc for {publication.name} readers · {publication.subscriber_count.toLocaleString("en-US")} subscribers
            </p>
          </div>
          <Link to="/room" className="shrink-0 text-sm underline underline-offset-4">Editor room</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-10 px-5 py-10">
        <DemandCounter bloc={bloc} />
        <div className="grid gap-10 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            {bloc.status === "closed" && <DealCode bloc={bloc} />}
            <RequestForm onSubmit={onSubmit} open={bloc.status === "pooling"} />
          </div>
          <div className="lg:col-span-3">
            <Shortlist reviews={reviews} publication={publication} untested={untested} />
          </div>
        </div>
        <p className="border-t border-border pt-4 text-xs text-muted-foreground">
          Demo running on sample reviews and sample product data. We work for our readers: brands bid for the bloc, and
          every deal is disclosed as negotiated.
        </p>
      </main>
    </div>
  );
}