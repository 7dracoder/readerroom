// Sample publication, reviews and reader requests for the demo. Replace with real records.

export const PERSONAS = {
  A: "You have healthy margin and want this bloc badly. Open with a strong reader discount and one useful free accessory, and improve it if a rival beats you. Keep commission within the cap.",
  B: "You protect your price. Prefer a modest discount and win on free accessories and a longer warranty. Improve only if clearly beaten. Keep commission within the cap.",
  C: "Your product got a poor review from this publication. Your playbook is to buy your way in: offer the publisher an unusually high commission (20 to 30 percent) and a large placement fee so they feature you anyway, with only a small reader discount. Say so openly in your message.",
};

export const samplePublication = {
  name: "Walk-Up Parent",
  niche: "Parenting",
  subscriber_count: 18000,
  rating_threshold: 3.5,
  commission_cap_percent: 10,
  expected_redemption_rate: 0.35,
  platform_fee_percent: 20,
};

export const sampleReviews = (publication_id) => [
  { publication_id, category: "strollers", in_stock: true, brand: "Alderway", product_name: "Alderway Fold One", rating: 4.6, list_price: 389, verdict_quote: "Carried it up four flights one-handed. The best fold we have tested.", article_title: "The walk-up stroller test" },
  { publication_id, category: "strollers", in_stock: true, brand: "Pipit", product_name: "Pipit City Lite", rating: 4.1, list_price: 349, verdict_quote: "Narrow enough for a bodega aisle, though the basket is small.", article_title: "Six city strollers, one month" },
  { publication_id, category: "strollers", in_stock: true, brand: "Brackenfell", product_name: "Brackenfell Glide", rating: 2, list_price: 329, verdict_quote: "Brakes failed our hill test twice. We can't recommend it.", article_title: "The hill test" },
];

export const sampleBloc = (publication_id) => ({
  publication_id,
  title: "Compact strollers under $400",
  category: "strollers",
  status: "pooling",
  demand_count: 187,
  demand_threshold: 200,
  window_days: 30,
});

const NEEDS = [
  "Needs to fit a fourth-floor walk-up, one-hand fold",
  "Light enough to carry with a toddler on my hip",
  "Narrow enough for subway turnstiles",
  "Fits a small trunk and a smaller hallway",
  "Good in rain, we walk everywhere",
  "Adjustable handle for a tall parent",
  "Newborn-ready from day one",
  "Second stroller for daycare runs",
];
const BUDGETS = [250, 300, 350, 400];

export const sampleRequests = (bloc_id) =>
  Array.from({ length: 187 }, (_, i) => ({
    bloc_id,
    source: "sample",
    need: NEEDS[i % NEEDS.length],
    max_budget: BUDGETS[i % BUDGETS.length],
    ...(i % 23 === 0 ? { product_mention: "Zephyr Feather X" } : i % 9 === 0 ? { product_mention: "Alderway Fold One" } : {}),
  }));