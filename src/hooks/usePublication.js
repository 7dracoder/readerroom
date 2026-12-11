import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { rows } from "@/lib/rows";

export default function usePublication() {
  const [state, setState] = useState({ loading: true, publication: null, commentCount: 0 });
  const reload = useCallback(async () => {
    const publication = rows(await base44.entities.Publication.filter({}, { sort: "-created_date", limit: 1 }))[0] ?? null;
    const commentCount = publication ? await base44.entities.Comment.count({ publication_id: publication.id }) : 0;
    setState({ loading: false, publication, commentCount });
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
}