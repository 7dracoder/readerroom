import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import AdForm from "@/components/ad/AdForm";
import AdPreview from "@/components/ad/AdPreview";
import ClaimList from "@/components/ad/ClaimList";
import { rows } from "@/lib/rows";

export const Route = createFileRoute("/_authed/brand")({
  head: () => ({ meta: [{ title: "Upload an ad · ReaderRoom" }] }),
  component: BrandPage,
});

function BrandPage() {
  const [state, setState] = useState({ loading: true, ad: null, claims: [] });
  const load = useCallback(async () => {
    const E = base44.entities;
    const ad = rows(await E.Ad.filter({}, { sort: "-created_date", limit: 1 }))[0] ?? null;
    const claims = ad ? rows(await E.Claim.filter({ ad_id: ad.id, stage: "original" }, { sort: "status", limit: 20 })) : [];
    setState({ loading: false, ad, claims });
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const { ad, claims } = state;
  const flagged = claims.filter((c) => c.status === "unsupported").length;
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-3">
        <div>
          <h1 className="font-heading text-3xl font-bold">Test your ad on our real readers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Before the crowd sees it, the claims checker compares every claim with the product page.</p>
        </div>
        <AdForm onSaved={load} />
      </div>
      <div className="space-y-4">
        {state.loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : !ad ? (
          <p className="border border-dashed border-foreground/40 p-6 text-sm text-muted-foreground">No ad yet. The checked ad and its claims will appear here.</p>
        ) : (
          <>
            <AdPreview label="Latest ad" brand={ad.brand_name} headline={ad.headline} body={ad.body} imageUri={ad.image_uri} />
            <div>
              <h2 className="font-heading text-xl font-bold">Claims checker</h2>
              <p className="mb-3 text-sm text-muted-foreground">
                {flagged ? `${flagged} of ${claims.length} claims flagged.` : `${claims.length} claims, all backed by the product page.`}
              </p>
              <ClaimList claims={claims} />
            </div>
            <Button asChild className="w-full"><Link to="/wall">Go to the reaction wall</Link></Button>
          </>
        )}
      </div>
    </div>
  );
}