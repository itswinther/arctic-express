// Credit packs with their own price (mik's pricing sheet, agent-chat research/2026-12-04-pricing-plan.md): Team 100
// checks for EUR 130 and Growth 500 checks for EUR 550, VAT on top. Starter (20 checks, EUR 30) and any other count stay
// on the per-check unit product (server/credits.ts ensureCreditPackProduct, units = checks). Each pack is its own
// one-time CREEM product, created by code and keyed by mode + credits + price, so a price change makes a new product
// and never charges from a stale id. grantForCheckout maps a pack's product to its credits (once per checkout).
// Product ids are cached in data/runtime/packs.json (gitignored), next to credits.json.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as creem from './clients/creem.ts'

import { PACKS, type Pack } from './packlist.ts'
export { PACKS, type Pack }
export const packById = (id: unknown): Pack | undefined => PACKS.find((p) => p.id === id)
export const packExternalId = (p: Pack): string => `pack-${p.credits}-${p.priceEur * 100}c-ex`

const file = () => process.env.TERVAS_PACKS_FILE ?? join(process.cwd(), 'data', 'runtime', 'packs.json')
type Cache = Record<string, string> // `<mode>:<external id>` -> CREEM product id
function load(): Cache {
  try {
    return existsSync(file()) ? (JSON.parse(readFileSync(file(), 'utf8')) as Cache) : {}
  } catch {
    return {} // only a cache: the product is found again by its external id
  }
}
function save(c: Cache): void {
  const f = file()
  mkdirSync(dirname(f), { recursive: true })
  const tmp = `${f}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(c, null, 2))
  renameSync(tmp, f)
}

/** The CREEM product of a pack in the current mode (created once). */
export async function ensurePackProduct(p: Pack): Promise<string> {
  const key = `${creem.currentMode()}:${packExternalId(p)}`
  const cached = load()[key]
  if (cached) return cached
  const prod = await creem.upsertProduct({
    external_id: packExternalId(p),
    name: `${p.name} pack: ${p.credits} business verifications`,
    description: `${p.credits} business verifications (EUR ${(p.priceEur / p.credits).toFixed(2)} each): web history, change flags, adverse media and an analyst memo`,
    price: p.priceEur * 100,
    currency: 'EUR',
    billing_type: 'onetime',
    tax_mode: 'exclusive',
    tax_category: 'saas',
  })
  const c = load()
  c[key] = prod.id
  save(c)
  return prod.id
}

/** The pack a CREEM product sells, or undefined (then it is not a pack). */
export async function packForProduct(productId: string): Promise<Pack | undefined> {
  for (const p of PACKS) if ((await ensurePackProduct(p)) === productId) return p
  return undefined
}
