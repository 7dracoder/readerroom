import { useState } from "react";

function host(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

// The tested brand's logo, taken from its product link; falls back to its initial.
export default function BrandLogo({ url, name = "" }) {
  const [failed, setFailed] = useState(false);
  const domain = host(url);
  const box = "flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-card shadow-sm";
  if (!domain || failed)
    return <span className={`${box} text-sm font-bold text-primary`}>{name.trim()[0]?.toUpperCase() || "?"}</span>;
  return (
    <span className={box}>
      <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=128`} alt={`${name} logo`} className="h-6 w-6 object-contain" onError={() => setFailed(true)} />
    </span>
  );
}