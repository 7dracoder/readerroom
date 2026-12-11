import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);
const EMPTY = { loading: false, bloc: null, publication: null, reviews: [], bids: [], events: [] };

function upsert(list, ev, blocId) {
  if (ev.type === "delete") return list.filter((x) => x.id !== ev.id);
  if (ev.data?.bloc_id !== blocId) return list;
  return list.some((x) => x.id === ev.id) ? list.map((x) => (x.id === ev.id ? { ...x, ...ev.data } : x)) : [...list, ev.data];
}

// Live state of the current bloc for the editor screens.
export default function useRoom() {
  const [room, setRoom] = useState({ ...EMPTY, loading: true });

  const reload = useCallback(async () => {
    const E = base44.entities;
    const bloc = rows(await E.Bloc.filter({}, { sort: "-created_date", limit: 1 }))[0] ?? null;
    if (!bloc) return setRoom(EMPTY);
    const [publication, reviews, bids, events] = await Promise.all([
      E.Publication.get(bloc.publication_id),
      E.Review.filter({ publication_id: bloc.publication_id, category: bloc.category }),
      E.Bid.filter({ bloc_id: bloc.id }, { sort: "-created_date", limit: 100 }),
      E.FirewallEvent.filter({ bloc_id: bloc.id }, { sort: "-created_date", limit: 100 }),
    ]);
    setRoom({ loading: false, bloc, publication, reviews: rows(reviews), bids: rows(bids), events: rows(events) });
  }, []);

  useEffect(() => {
    reload();
    const E = base44.entities;
    const unsubs = [
      E.Bloc.subscribe((ev) =>
        setRoom((r) => (r.bloc && ev.id === r.bloc.id && ev.type !== "delete" ? { ...r, bloc: { ...r.bloc, ...ev.data } } : r)),
      ),
      E.Bid.subscribe((ev) => setRoom((r) => ({ ...r, bids: upsert(r.bids, ev, r.bloc?.id) }))),
      E.FirewallEvent.subscribe((ev) => setRoom((r) => ({ ...r, events: upsert(r.events, ev, r.bloc?.id) }))),
      E.Review.subscribe((ev) =>
        setRoom((r) => ({ ...r, reviews: r.reviews.map((x) => (x.id === ev.id && ev.type === "update" ? { ...x, ...ev.data } : x)) })),
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [reload]);

  const patchBloc = (patch) => setRoom((r) => (r.bloc ? { ...r, bloc: { ...r.bloc, ...patch } } : r));
  return { ...room, reload, patchBloc };
}