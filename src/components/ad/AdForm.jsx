import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/call";
import { saveAd } from "@/lib/ad-fns";

const BLANK = { brand_name: "", headline: "", body: "", product_url: "", product_page_text: "" };

export default function AdForm({ onSaved }) {
  const save = useServerFn(saveAd);
  const [form, setForm] = useState(BLANK);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const field = (k) => ({ id: k, value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const res = await call(async () => {
      const image_uri = file ? (await base44.integrations.Core.UploadPrivateFile({ file })).file_uri : undefined;
      return save({ data: { ...form, product_page_text: form.product_page_text.trim() || undefined, image_uri } });
    });
    if (res) {
      setForm(BLANK);
      setFile(null);
      await onSaved();
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4 border border-foreground bg-card p-5">
      <h2 className="font-heading text-xl font-bold">Upload an ad to test</h2>
      <div className="space-y-1.5"><Label htmlFor="brand_name">Brand</Label><Input required maxLength={80} {...field("brand_name")} /></div>
      <div className="space-y-1.5"><Label htmlFor="headline">Ad headline</Label><Input required minLength={3} maxLength={200} {...field("headline")} /></div>
      <div className="space-y-1.5"><Label htmlFor="body">Ad text</Label><Textarea required minLength={3} maxLength={1500} rows={4} {...field("body")} /></div>
      <div className="space-y-1.5">
        <Label htmlFor="image">Ad image (optional)</Label>
        <Input id="image" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      <div className="space-y-1.5"><Label htmlFor="product_url">Product page link</Label><Input required type="url" maxLength={4000} placeholder="https://" {...field("product_url")} /></div>
      <div className="space-y-1.5">
        <Label htmlFor="product_page_text">Product page text (only if the link can't be read)</Label>
        <Textarea rows={3} maxLength={20000} {...field("product_page_text")} />
      </div>
      <Button type="submit" disabled={busy} className="w-full">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {busy ? "Reading the product page and checking claims..." : "Check claims"}
      </Button>
    </form>
  );
}