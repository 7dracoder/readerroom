export const VERDICT = {
  BUY: { bg: "bg-[#22c55e]", text: "text-[#22c55e]", label: "BUY" },
  SCROLL: { bg: "bg-[#b91c1c]", text: "text-[#f87171]", label: "SCROLL" },
  ROAST: { bg: "bg-[#ef4444]", text: "text-[#ef4444]", label: "ROAST" },
};
export const SEGMENT_COLORS = ["bg-sky-500", "bg-fuchsia-500", "bg-amber-500", "bg-teal-500"];
export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
