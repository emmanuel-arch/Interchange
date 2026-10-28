// ─────────────────────────────────────────────────────────────────────────────
// THE INTERCHANGE REPORT CATALOGUE — what a member can buy, and what it costs.
//
// ── THE COMMERCIAL SHAPE, AND WHY IT IS THIS SHAPE ───────────────────────────
// Metropol sell per report, per pull, with no free tier: a lender integrates
// once and then pays for every question, including the ones that turn out to be
// about a borrower they already know. That model is what makes bureau data
// expensive to use defensively — you cannot afford to check often.
//
// The Interchange charges on the same AXIS, so a member already integrated with
// Metropol understands the bill without a meeting, and then differs in two ways
// that are the whole pitch:
//
//   1. ECOSYSTEM-NATIVE REPORTS ARE FREE ABOVE A CONTRIBUTION-LINKED TIER.
//      Exposure, delinquency, intent and cohort are computed from members'
//      own live books. The marginal cost of answering is a few milliseconds of
//      somebody else's Postgres, so charging per query would be rent, not price.
//      What a member "pays" is contribution: publish your book, query the
//      network. Stop publishing and the free tier goes to zero — enforced in
//      the policy engine, not in a contract.
//
//   2. BUREAU-BACKED REPORTS ARE PASSTHROUGH PLUS A STATED MARGIN.
//      A Metropol pull costs real money on somebody's contract. The member who
//      holds that contract (Micromart today) makes the call and is reimbursed;
//      the Interchange adds a margin that is PRINTED ON THE INVOICE rather than
//      buried in a blended rate. A member who wants the bureau relationship
//      themselves can go and get one — the point is that they do not have to.
//
// ── ON THE PRICES BELOW (27 Oct 2026) ────────────────────────────────────────
// Every bureau-backed price is the Interchange API Rate Card
// (INTERCHANGE_CARD in lib/codes/metropol-rate-card.ts), summed over the entry's
// own `bureauReports` — never typed beside it. `bureauCost` is the bureau's
// charge for those reports WITH its excise and VAT, which the contract holder
// pays and is reimbursed; `interchangeFee` is everything above it (the
// contract-holder fee and the Interchange fee). The two add up to the card.
//
// Until 27 Oct the fee sat on Metropol's NET price, so a report 8 billed 110
// while the contract holder paid Metropol 127.60 for it: every pull a member
// made on another's contract cost the holder money. Report 16 is not on either
// card, so a bundle that includes it is priced WITHOUT it and says so.
// ─────────────────────────────────────────────────────────────────────────────

import { cardCost, cardSplit } from "@/lib/codes/metropol-rate-card";

/** Card pricing for a report assembled from these bureau reports. */
function priced(bureauReports: number[]): { bureauCost: number; interchangeFee: number } {
  const s = cardSplit(bureauReports);
  return { bureauCost: s.bureauGrossKes, interchangeFee: Math.round((s.cardKes - s.bureauGrossKes) * 100) / 100 };
}

export type ReportSource =
  /** Computed from members' live books. No third party, no marginal cost. */
  | "ecosystem"
  /** Fetched from Metropol by the member holding the contract. Billed per pull. */
  | "bureau"
  /** Both, assembled into one document. */
  | "hybrid";

/**
 * `bundle` is JSON plus the rendered PDF, base64, in ONE response.
 *
 * It exists because a bureau pull costs money: a caller that wants both the
 * structured file (to store, to score, to satisfy a stage gate) and the
 * document (to hand to an officer) would otherwise have to ask twice and be
 * billed twice for the same bytes. One pull, one render, both artefacts.
 */
export type ReportFormat = "json" | "pdf" | "html" | "bundle";

export type InterchangeReport = {
  /** Metropol's integer where an equivalent exists; 20+ where it does not. */
  type: number;
  code: string;
  name: string;
  /** The decision question, in a credit officer's words. */
  answers: string;
  source: ReportSource;
  /** Consent scopes a caller must hold. Enforced by the gate, not by this list. */
  requiredScopes: string[];
  /** Metropol report types this is assembled from, where source involves the bureau. */
  bureauReports: number[];
  formats: ReportFormat[];
  /** The bureau's charge for `bureauReports`, with its excise and VAT, KES. Reimbursed to the contract holder. */
  bureauCost: number;
  /** Everything above the bureau's charge: the contract-holder fee and the Interchange fee, KES. */
  interchangeFee: number;
  /** False while specified but not yet answering. */
  live: boolean;
  /** What a lender gets here that a bureau report cannot contain. */
  edge?: string;
};

export const REPORTS: InterchangeReport[] = [
  {
    type: 1,
    code: "report-1",
    name: "Identity Verification",
    answers: "Is this ID real, and is it the person in front of me?",
    source: "bureau",
    requiredScopes: ["kyc.verify"],
    bureauReports: [1],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([1]),
    live: true,
  },
  {
    type: 2,
    code: "report-2",
    name: "Delinquency Status",
    answers: "Are they in default right now, anywhere in this ecosystem?",
    source: "ecosystem",
    requiredScopes: ["ecosystem.exposure"],
    bureauReports: [],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([]),
    live: true,
    edge: "Live from member books, where the bureau's equivalent is a monthly submission cycle behind.",
  },
  {
    type: 3,
    code: "report-3",
    name: "Interchange Score",
    answers: "What is the network's number on this person, and why?",
    source: "hybrid",
    requiredScopes: ["ecosystem.exposure", "mpesa.crunch", "model.train"],
    bureauReports: [3],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([3]),
    live: false,
    edge: "Reason codes from SHAP, and a model trained on outcomes the bureau never sees — including loans other members declined.",
  },
  {
    type: 11,
    code: "report-11",
    name: "Cashflow & Affordability",
    answers: "What can they actually afford to repay each month?",
    source: "hybrid",
    requiredScopes: ["mpesa.crunch"],
    bureauReports: [11],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([11]),
    live: false,
    edge: "M-Pesa statement features computed from the rail itself, not a bureau's income model.",
  },
  {
    type: 8,
    code: "report-8",
    name: "Credit Info",
    answers: "Every credit account on file, and how each one is performing.",
    source: "bureau",
    requiredScopes: ["bureau.pull"],
    // Metropol's report 8 on its own: the account list, the sector split, the
    // enquiry windows and the headline score that report 12 does NOT carry.
    // Kept as its own product rather than folded into 12 because it is the
    // cheapest pull that still answers "what do they already owe, and to whom",
    // which is the question most officer reviews actually turn on.
    bureauReports: [8],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([8]),
    live: true,
    edge:
      "The same bureau bytes a direct Metropol integration returns, re-read as a decision: live totals, concentration, arrears staleness, and the accounts that actually carry the risk.",
  },
  {
    type: 12,
    code: "report-12",
    name: "Credit File",
    answers: "Everything on file, read as a decision rather than as a dump.",
    source: "hybrid",
    requiredScopes: ["bureau.pull"],
    // 12 carries identity, scrub and the 12-month trend; 8 carries the headline
    // score that 12 omits; 11 carries income; 16 carries the instalment load.
    bureauReports: [12, 8, 11, 16],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([12, 8, 11, 16]),
    live: true,
    edge:
      "Totals, concentration, staleness and stacking velocity computed on top of the bureau's own fields — none of which appear on Metropol's own report.",
  },
  {
    type: 20,
    code: "exposure-v1",
    name: "Ecosystem Exposure",
    answers: "Is this borrower, who looks clean to me, servicing loans elsewhere right now?",
    source: "ecosystem",
    requiredScopes: ["ecosystem.exposure"],
    bureauReports: [],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([]),
    live: true,
    edge: "No bureau can sell this. It is answered from live books in under half a second, and it is free at the point of use.",
  },
  {
    type: 21,
    code: "report-21",
    name: "Intent Signal",
    answers: "Who is this borrower shopping with right now?",
    source: "ecosystem",
    requiredScopes: ["ecosystem.exposure"],
    bureauReports: [],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([]),
    live: false,
    edge: "Applications across members in the last 30 days, approved and declined. A bureau sees neither.",
  },
  {
    type: 22,
    code: "report-22",
    name: "Contactability",
    answers: "When and how do we actually reach this person?",
    source: "ecosystem",
    requiredScopes: ["collections.contact"],
    bureauReports: [],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([]),
    live: false,
    edge:
      "Built on 1.34M call dispositions and 150K promises-to-pay already in CollectBox. Note the number collision: Metropol's own report 22 is a 12-month account history and is NOT in Micromart's contract (E029).",
  },
  {
    type: 23,
    code: "report-23",
    name: "Cohort Benchmark",
    answers: "How does this borrower compare with their peers across the ecosystem?",
    source: "ecosystem",
    requiredScopes: ["ecosystem.exposure", "model.train"],
    bureauReports: [],
    formats: ["json", "pdf", "html", "bundle"],
    ...priced([]),
    live: false,
  },
];

export const reportByType = (type: number) => REPORTS.find((r) => r.type === type);
export const reportByCode = (code: string) => REPORTS.find((r) => r.code === code);
export const liveReports = () => REPORTS.filter((r) => r.live);

export type Quote = {
  type: number;
  name: string;
  bureauCost: number;
  interchangeFee: number;
  total: number;
  /** True when the caller's contribution-linked free tier covers this call. */
  freeAtPointOfUse: boolean;
  tariffSource: "metropol" | "indicative";
  currency: "KES";
};

/**
 * What one call costs this member.
 *
 * Ecosystem-native reports are free at the point of use for a CONTRIBUTING
 * member and refused outright for one that has stopped — the gate decides that,
 * not this function. What is priced here is the part with a real marginal cost.
 */
export function quote(
  type: number,
  opts: { contributing: boolean; tariffLoaded?: boolean; holder?: boolean } = { contributing: true },
): Quote | null {
  const r = reportByType(type);
  if (!r) return null;
  const free = r.source === "ecosystem" && opts.contributing;
  // The contract holder pulls on its own subscription: the bureau bills it
  // directly and the Interchange charges it nothing (TC-FPA-2026-02, 9.8). Its
  // cost is the bureau's charge alone, and that is what it is shown.
  const fee = free || opts.holder ? 0 : r.interchangeFee;
  return {
    type: r.type,
    name: r.name,
    bureauCost: free ? 0 : r.bureauCost,
    interchangeFee: fee,
    total: free ? 0 : Math.round((r.bureauCost + fee) * 100) / 100,
    freeAtPointOfUse: free,
    // "metropol" whenever the rate card prices every report in the set; a bundle
    // holding an unpriced one (16) is flagged rather than quoted as though whole.
    tariffSource: opts.tariffLoaded || cardCost(r.bureauReports).unpriced.length === 0 ? "metropol" : "indicative",
    currency: "KES",
  };
}
