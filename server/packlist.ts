// The priced packs (mik's pricing sheet, agent-chat research/2026-12-04-pricing-plan.md). Plain data, no imports, so the
// web app's /pricing page and the server (server/packs.ts: CREEM products and grants) read the same numbers.
export interface Pack {
  id: 'team' | 'growth'
  name: string
  credits: number
  priceEur: number
}
export const PACKS: readonly Pack[] = [
  { id: 'team', name: 'Team', credits: 100, priceEur: 130 },
  { id: 'growth', name: 'Growth', credits: 500, priceEur: 550 },
] as const
/** Starter is 20 checks on the per-check product (EUR 1.50 each = EUR 30); the free trial is server/accounts.ts WELCOME_CHECKS. */
export const STARTER_CHECKS = 20
export const SALES_EMAIL = 'sales@tervas.app'
export const SUPPORT_EMAIL = 'support@tervas.app'
