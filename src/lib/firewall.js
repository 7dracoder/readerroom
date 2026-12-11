// The integrity firewall. Pure code: no prompt can change what it returns.

// Value of a bid to one reader, in dollars. Commission and placement fees are
// deliberately absent: money paid to the publisher can never improve a ranking.
export function readerValue(bid) {
  const saving = (bid.list_price * bid.discount_percent) / 100;
  const perks = (bid.perks?.length ?? 0) * 15;
  const warranty = Math.max(0, (bid.warranty_months ?? 0) - 12) * 1.5;
  return Math.round(saving + perks + warranty);
}

export function checkBid({ bid, review, publication }) {
  if (!review) {
    return { status: "rejected", rule: "unreviewed", reason: "We haven't tested this, so it can't be recommended at any price.", quote: "" };
  }
  if (review.rating < publication.rating_threshold) {
    return {
      status: "rejected",
      rule: "low_rating",
      reason: `We rated the ${review.product_name} ${review.rating}/5, below our ${publication.rating_threshold}/5 bar. Ranking is not for sale.`,
      quote: review.verdict_quote,
    };
  }
  if (bid.commission_percent > publication.commission_cap_percent) {
    return {
      status: "rejected",
      rule: "commission_cap",
      reason: `${bid.commission_percent}% commission is above our disclosed ${publication.commission_cap_percent}% cap. Compete on price and perks for readers.`,
      quote: "",
    };
  }
  if (review.in_stock === false) {
    return { status: "requote_required", rule: "stale_quote", reason: `${review.product_name} is out of stock. The brand must re-quote.`, quote: "" };
  }
  if (bid.list_price !== review.list_price) {
    return {
      status: "requote_required",
      rule: "stale_quote",
      reason: `Price moved from $${bid.list_price} to $${review.list_price} mid-negotiation. The brand must re-quote.`,
      quote: "",
    };
  }
  return { status: "valid" };
}