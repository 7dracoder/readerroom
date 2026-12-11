import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

export default function AdPreview({ label, brand, headline, body, imageUri }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    setSrc("");
    if (!imageUri) return;
    let on = true;
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: imageUri }).then((r) => on && setSrc(r.signed_url));
    return () => {
      on = false;
    };
  }, [imageUri]);

  return (
    <article className="border border-foreground bg-card p-5">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}{brand ? ` · ${brand}` : ""}</p>
      {src && <Image src={src} alt={headline} fittingType="fit" className="mt-3 h-48 w-full" />}
      <h3 className="mt-3 font-heading text-2xl font-bold leading-tight">{headline}</h3>
      <p className="mt-2 whitespace-pre-line text-sm">{body}</p>
    </article>
  );
}