# Pricing

Owner: business lead. If this file and the code disagree, `shared/contract.ts` (`CREDIT_PACK`, `PORTFOLIO_SWEEP`) and `server/packlist.ts` (`PACKS`) are what the app charges; fix whichever is wrong.

## The rule
Two units that mean the same thing at every company that onboards businesses:
- **a check**: one business reviewed once (web history, change flags, adverse media, store policies, analyst memo);
- **a monitored merchant**: one approved business whose website we watch, per month.

A merchant-of-record, a payment provider, a marketplace or a neobank all buy the same two units; only the volume differs. So the price list is one list, with packs and plans by volume, not by industry.

## Price list
| | Price | Billed through CREEM as |
| --- | --- | --- |
| Check | **€1.50** | Prepaid credits: 1 credit per check |
| Monitoring | **€0.50 per monitored merchant per month**, only merchants with live sales | Usage meter, billed monthly |
| Founder pre-check | **€9 one-off** | One-time product |

## Packs (pay as you go, no contract)
| Pack | Checks | Price | Per check | For |
| --- | --- | --- | --- | --- |
| **Starter** | 20 | €30 | €1.50 | Trying it, small platforms |
| **Team** | 100 | €130 | €1.30 | A review team's month |
| **Growth** | 500 | €550 | €1.10 | Busy platforms not ready for a plan |

All three are sold on [/pricing](https://tervas.app/pricing), plus VAT; on the check page a buyer can also pick any number from 5 to 1,000 at €1.50. Signing in with Google gives one free check (`server/accounts.ts`).

## Portfolio Sweep (done for you, the first purchase)
| What | Price | Where |
| --- | --- | --- |
| Up to 250 of the buyer's business customers checked within 48 hours; a ranked report (Escalate, Review, nothing above low) with the evidence for each flag; a 30-minute walkthrough of the Escalate cases with their risk lead; the Escalate cases monitored free for 30 days | **€375 one-off** + VAT (250 credits) | [/sweep](https://tervas.app/sweep), [/pricing](https://tervas.app/pricing), sample at [/sweep/sample](https://tervas.app/sweep/sample) |

Our cost: 250 checks × €0.12–0.21 = €30–53, plus the walkthrough.

Credits are valid for 12 months. A check that fails on our side is refunded automatically (already in the code).

## Plans (monthly subscription through CREEM)
| Plan | Price | Includes | Over the limit | Extras |
| --- | --- | --- | --- | --- |
| **Platform** | €1,000 / month (€10,000 / year: 2 months free) | 500 checks + 1,000 monitored merchants (€1,250 at list price, 20 % off) | €1.50 / check, €0.50 / merchant | API and webhooks into their review queue, their own review checklist as checks, 1-working-day support |
| **Enterprise** | from €5,000 / month | Volume pricing | Agreed | Custom checks, EU data residency, SSO, named contact |

## Offers
1. **Free back-test pilot:** up to 200 checks on the platform's last 30 days of applications, compared with the decisions they actually made. They see accuracy on their own data before paying.
2. **Design partner (first 3 platforms):** 50 % off the Platform plan for 6 months, in exchange for outcome labels (approved / rejected / later offboarded). The labels make the checks better for every customer.
3. **Founder pre-check referral:** a platform links the €9 pre-check from its application page; it gets 20 % of each sale through CREEM revenue splits. Founders avoid a permanent rejection, the platform gets cleaner applications.
4. **Annual billing:** 2 months free on any plan.

## Who buys it, and what a check and a monitored merchant are there
| Segment | Examples | A check is | Monitoring watches | Likely plan |
| --- | --- | --- | --- | --- |
| Merchant of record | CREEM, Paddle, Polar, Dodo Payments, Lemon Squeezy, FastSpring | A store applying to sell | Approved stores' sites for product changes after approval | Team pack → Platform |
| Payment providers with sub-merchants | Mollie, GoCardless, Stripe Connect and Adyen for Platforms customers | A sub-merchant being onboarded | Sub-merchants' sites (transaction laundering) | Platform → Enterprise |
| Marketplaces, app stores, affiliate networks | Any platform verifying sellers or partners | A seller or partner applying | Sellers' own sites and claims | Growth pack → Platform |
| Neobanks with business accounts | Holvi, Qonto, Revolut Business | A business account opening | Business customers' sites (ongoing due diligence) | Enterprise |
| B2B lenders, factoring, supplier onboarding | Any team approving a company | A company being approved | Borrowers' or suppliers' sites | Packs |
| Founders | Anyone applying to a platform | Their own site before applying | — | €9 pre-check |

## What a bill looks like (volumes are illustrative, not customer data)
| Customer | Applications / month | Monitored merchants | Monthly bill | Per year |
| --- | --- | --- | --- | --- |
| Small MoR | 100 | 500 | Team pack €130 + 500 × €0.50 = **€380** (monitoring invoiced once on a plan) | €4,560 |
| Mid MoR | 500 | 3,000 | Platform €1,000 + 2,000 extra merchants × €0.50 = **€2,000** | €20,000–24,000 |
| Neobank | 1,000 | 10,000 | €1,500 + €5,000 = €6,500 at list → **Enterprise** | ~€60,000+ |

For comparison, the median Sayari contract is about $61k a year (vendr.com, unverified; in `docs/RESEARCH.md`).

## Our cost and margin
| | Cost to us | Price | Margin |
| --- | --- | --- | --- |
| Check | **€0.12 mean, €0.21 highest** over 92 real runs ([`docs/VERDA.md`](VERDA.md); Keenable calls + Verda tokens; the Verda price per token is a constant in `server/clients/usage.ts`) | €1.50 | ~92 % |
| Monitored merchant / month | ~€0.05 (estimate: a few page fetches and one Verda comparison; Keenable Monitors are free for now) | €0.50 | ~90 % |

## Why the customer comes out ahead (model, not measured)
A check is worth buying when its price is below the analyst time it saves plus the fraud losses it avoids. With a 10-minute review at €25/h made 40 % faster, the time saved alone is ~€1.70, above €1.50; with a 20-minute review it is ~€5. Monitoring at €0.50 / month is about 2 % of what an approved merchant is worth to a MoR (~€460 over 24 months at ~1.5 % net take on €1,500 / month of sales, 15 % discount rate: all assumptions). Replace the assumptions with a sponsor's real numbers when we have them.

## Sold today, and not yet
Sold live through CREEM (live mode since 2026-12-04, VAT added on top, `tax_mode: exclusive`): single checks (5 to 1,000 at €1.50), Starter, Team and Growth, and the Portfolio Sweep. Not in the app yet: the Platform plan (a CREEM test-mode product, no checkout page) and the €9 founder pre-check (`POST /api/precheck/checkout` in `server/index.ts`, no page).

Wired since 2026-12-03 (`server/billing.ts`): the **monitoring meter**. Approving a merchant (its Keenable monitor is created) sends one `merchant.monitored` usage event to the CREEM meter `tervas-monitored-merchants` (count), with the event id `tervas-mon:<customer>:<domain>:<YYYY-MM>`, so a merchant is billed at most once per customer and month (CREEM dedupes on the event id; checked in test mode; payments are live, and the meter has not yet billed a live customer). `local-*` customers use a local meter of the same shape. `GET /api/credits` shows this month's monitored merchants. The **Platform plan** exists as a CREEM test-mode product (`tervas-platform-monthly`, €1,000 a month) whose usage price bills the meter at €0.50 per merchant above 1,000, postpaid at renewal. Not yet: a pay-as-you-go monitoring subscription (CREEM refuses a subscription with a €0 base price, so pack customers' merchants are metered but not invoiced until they are on a plan), and CREEM's refund and credit webhooks are recorded, not acted on.
