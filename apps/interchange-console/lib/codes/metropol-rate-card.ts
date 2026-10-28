// ─────────────────────────────────────────────────────────────────────────────
// METROPOL'S API RATE CARD — as the Interchange prices bureau reach.
//
// A COPY of connected-suite/src/lib/crb/rate-card.ts, because the Registry is a
// separate deployment with no import path into the LMS. Change both together.
// What MEMBERS pay is the Interchange's own card, at the foot of this file.
//
// Source: "MICROMART API Rate Card – V2", Metropol Credit Reference Bureau Ltd,
// received 22 Sep 2026. KES per request, EXCLUSIVE of 16% VAT and 10% excise.
// Report 16 is entitled but not on the card; 22 is not in the contract.
// ─────────────────────────────────────────────────────────────────────────────

export const RATE_CARD = {
  id: "metropol-api-v2",
  title: "MICROMART API Rate Card – V2",
  vatPct: 16,
  excisePct: 10,
  prices: { 1: 25, 2: 25, 3: 50, 4: 80, 5: 80, 6: 25, 8: 100, 10: 150, 11: 175, 12: 200, 13: 100, 14: 200 } as Readonly<Record<number, number>>,
} as const;

/** Net KES per request, or null when the card does not price the report. */
export function rateCardPrice(reportType: number): number | null {
  const p = RATE_CARD.prices[reportType];
  return typeof p === "number" ? p : null;
}

/**
 * The card's price for a set of reports pulled together, net. A report the card
 * does not price (16) adds `unpriced` rather than a guess, so a bundle that
 * contains one says so instead of quietly understating.
 */
export function cardCost(reports: number[]): { net: number; unpriced: number[] } {
  let net = 0;
  const unpriced: number[] = [];
  for (const r of reports) {
    const p = rateCardPrice(r);
    if (p == null) unpriced.push(r);
    else net += p;
  }
  return { net, unpriced };
}

/** Excise on the fee, VAT on fee + excise — the same rule as the LMS copy. */
export function grossOf(net: number): number {
  const excise = (net * RATE_CARD.excisePct) / 100;
  return Math.round((net + excise) * (1 + RATE_CARD.vatPct / 100) * 100) / 100;
}

// ─────────────────────────────────────────────────────────────────────────────
// THE INTERCHANGE'S OWN CARD (27 Oct 2026) — what a member pays per ANSWERED
// report in the shared bureau lane: the Interchange API Rate Card, effective
// 1 Nov 2026, agreed by all four parties in TC-FPA-2026-02 (clause 9, Schedule 4).
//
// Every card price has three parts, and nothing else:
//   · the bureau's charge with its excise and VAT (grossOf above), reimbursed to
//     the contract holder at cost;
//   · a contract-holder fee of 10% of the bureau's NET price, to the holder;
//   · the Interchange fee — the balance, BirgenAI Hub's. A member on its own
//     bureau contract (the own-contract lane) pays only this part.
//
// Report 4 (the bureau's own PDF) is not offered and 16 is unpriced on the
// bureau's card, so neither has a card price: a set that holds one is priced
// without it and says so in `unpriced`, exactly as cardCost does.
// LMS copy: connected-suite/src/lib/crb/rate-card.ts. Change both together.
// ─────────────────────────────────────────────────────────────────────────────

export const INTERCHANGE_CARD = {
  id: "interchange-api-v1",
  effective: "2026-11-01",
  holderFeePct: 10,
  prices: { 1: 45, 2: 45, 3: 85, 5: 135, 6: 45, 8: 170, 10: 250, 11: 290, 12: 330, 13: 170, 14: 330 } as Readonly<Record<number, number>>,
} as const;

export type CardSplit = {
  /** What a member in the shared lane pays: the sum of the card prices. */
  cardKes: number;
  /** The bureau's net price for the same reports. */
  bureauNetKes: number;
  /** The bureau's charge with excise and VAT — reimbursed to the contract holder. */
  bureauGrossKes: number;
  /** 10% of the bureau's net price — the contract holder's fee. */
  holderFeeKes: number;
  /** The balance — BirgenAI Hub's, and the whole charge in the own-contract lane. */
  interchangeFeeKes: number;
  unpriced: number[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The card price of a set of answered reports, and where each shilling of it goes. */
export function cardSplit(reports: number[]): CardSplit {
  let card = 0;
  let net = 0;
  const unpriced: number[] = [];
  for (const r of reports) {
    const c = INTERCHANGE_CARD.prices[r];
    const n = rateCardPrice(r);
    if (typeof c !== "number" || n == null) {
      unpriced.push(r);
      continue;
    }
    card += c;
    net += n;
  }
  const gross = grossOf(net);
  const holder = round2((net * INTERCHANGE_CARD.holderFeePct) / 100);
  return { cardKes: card, bureauNetKes: net, bureauGrossKes: gross, holderFeeKes: holder, interchangeFeeKes: round2(card - gross - holder), unpriced };
}
