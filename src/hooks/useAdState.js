import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { rows } from "@/lib/rows";

const EMPTY = { loading: false, ad: null, run: null, original: null, rewrite: null, rewriteRun: null };

// The latest ad and where it is in the test: original run, rewrite, and the rewrite's hold-out run.
export default function useAdState() {
  const [state, setState] = useState({ ...EMPTY, loading: true });
  const reload = useCallback(async () => {
    const E = base44.entities;
    const ad = rows(await E.Ad.filter({}, { sort: "-created_date", limit: 1 }))[0];
    if (!ad) return setState(EMPTY);
    const [runRows, rewriteRows] = await Promise.all([
      E.Run.filter({ ad_id: ad.id, status: { $ne: "failed" } }, { sort: "-created_date", limit: 20 }),
      E.Rewrite.filter({ ad_id: ad.id }, { sort: "-created_date", limit: 10 }),
    ]);
    const runs = rows(runRows);
    const rewrites = rows(rewriteRows);
    const rewrite = rewrites.find((r) => r.status === "accepted") ?? rewrites[0] ?? null;
    setState({
      loading: false,
      ad,
      run: runs[0] ?? null,
      original: runs.find((r) => r.kind === "original") ?? null,
      rewrite,
      rewriteRun: (rewrite && runs.find((r) => r.rewrite_id === rewrite.id)) ?? null,
    });
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
}