import { useState } from "react";
import { Loader2, Swords } from "lucide-react";

// One box: paste a product link (optionally your own ad copy) and run the whole Gauntlet.
export default function GauntletBar({ busy, step, onRun }) {
  const [url, setUrl] = useState("");
  const [own, setOwn] = useState(false);
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const ok = /^https?:\/\/.+\..+/.test(url.trim()) && (!own || (headline.trim().length > 2 && body.trim().length > 2));
  const input = "w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ok && !busy) onRun({ product_url: url.trim(), ...(own ? { headline: headline.trim(), body: body.trim() } : {}) });
      }}
      className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-white to-white p-4"
    >
      <p className="mb-2 text-xs uppercase tracking-widest text-neutral-500">⚔️ Run the Gauntlet · paste a product page, we check the claims, test the ad on the crowd, rewrite it and re-test</p>
      <div className="flex flex-col gap-2 md:flex-row">
        <input className={input} placeholder="https://brand.com/products/..." value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} />
        <button type="submit" disabled={!ok || busy} className="group flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Swords className="h-4 w-4 transition-transform group-hover:rotate-12 group-hover:scale-125" />}
          {busy ? step || "Running..." : "Run the Gauntlet"}
        </button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm text-neutral-500">
        <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} disabled={busy} /> Write my own ad (otherwise we draft the brand's ad from the page)
      </label>
      {own && (
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <input className={input} placeholder="Ad headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={200} disabled={busy} />
          <input className={input} placeholder="Ad text" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1500} disabled={busy} />
        </div>
      )}
    </form>
  );
}