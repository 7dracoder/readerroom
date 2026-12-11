// The fixed message format every agent in the room posts in. Anything that enters the
// wall, from an in-app agent or pasted from an outside room, goes through parseLine.
//   REACTION | Maria | SCROLL | "breaks in a week" | comment#4821 | theme:durability

export const VERDICTS = ["BUY", "SCROLL", "ROAST"];
export const THEMES = ["price", "durability", "trust", "fit", "convenience", "claims", "other"];
export const FORMAT_EXAMPLE = 'REACTION | Maria | SCROLL | "breaks in a week" | comment#4821 | theme:durability';

export const RULE_LABEL = {
  no_evidence: "No real comment cited",
  bad_format: "Not in the room format",
  unknown_persona: "Not a reader in this crowd",
  not_on_jury: "Not on the jury",
  duplicate: "Already reacted",
  crowd_edited: "Crowd edited during a run",
  unsupported_claim: "Claim not on the product page",
  not_enough_data: "Not enough data yet",
};

// Returns null when the line is not a reaction in the fixed format. ref is null when no comment is cited.
export function parseLine(line) {
  const parts = String(line).split("|").map((s) => s.trim());
  if (parts.length < 4 || parts[0].toUpperCase() !== "REACTION") return null;
  const verdict = parts[2].toUpperCase();
  const quote = parts[3].replace(/^["“]+|["”]+$/g, "").trim();
  if (!parts[1] || !VERDICTS.includes(verdict) || !quote) return null;
  const ref = /^comment#(\d+)$/i.exec(parts[4] ?? "");
  const theme = /^theme:\s*(\w+)$/i.exec(parts[5] ?? "")?.[1]?.toLowerCase();
  return { name: parts[1], verdict, quote, ref: ref ? Number(ref[1]) : null, theme: THEMES.includes(theme) ? theme : "other" };
}

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// True only when the quote really appears on the product page. A claim with no such quote is unsupported.
export function quoteOnPage(quote, pageText) {
  const q = norm(quote);
  return q.length >= 8 && norm(pageText).includes(q);
}