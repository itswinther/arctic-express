// Loads .env once (Node >= 21 has process.loadEnvFile). Never log values.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

let loaded = false

export function loadEnv(): void {
  if (loaded) return
  loaded = true
  const file = join(process.cwd(), '.env')
  if (existsSync(file)) process.loadEnvFile(file)
}

export function env(name: string, fallback?: string): string {
  loadEnv()
  const v = process.env[name]
  if (v !== undefined && v !== '') return v
  if (fallback !== undefined) return fallback
  throw new Error(`Missing env ${name} (see .env.example)`)
}

export function envOptional(name: string): string | undefined {
  loadEnv()
  const v = process.env[name]
  return v ? v : undefined
}

/**
 * Switches the owner flips while the API runs (PUBLIC_SITE, PUBLIC_WEBHOOK_BASE): read from the .env file first, fresh
 * (cached ~2 s), and from process.env only when there is no .env file or the key is absent from it. loadEnv() copied
 * .env into process.env at startup, so reading process.env first would keep the startup value forever (finding S3).
 */
const fileCache = new Map<string, { at: number; vars: Record<string, string | undefined> | null; unreadable?: boolean }>()
export function envFileFirst(name: string, opts: { file?: string; now?: number } = {}): string | undefined {
  const file = opts.file ?? process.env.TERVAS_ENV_FILE ?? join(process.cwd(), '.env') // TERVAS_ENV_FILE: tests only
  const now = opts.now ?? Date.now()
  let c = fileCache.get(file)
  if (!c || now - c.at >= 2000 || now < c.at) {
    let vars: Record<string, string | undefined> | null = null
    let unreadable = false
    try {
      if (existsSync(file)) vars = parseEnv(readFileSync(file, 'utf8'))
    } catch {
      unreadable = true // a .env we cannot read opens nothing (fail closed), it does not fall back to the startup copy
    }
    c = { at: now, vars, unreadable }
    fileCache.set(file, c)
  }
  if (c.unreadable) return undefined
  if (c.vars && Object.prototype.hasOwnProperty.call(c.vars, name)) return c.vars[name]
  return process.env[name]
}

// ---------- CREEM mode (test | live), chosen by .env only ----------
// docs.creem.io/api-reference/introduction: production https://api.creem.io, test mode https://test-api.creem.io
// (both under /v1, header x-api-key); "Keys prefixed with creem_test_ use the sandbox environment" (docs.creem.io).
// Test and live use different API keys and separate webhook endpoints (docs.creem.io/getting-started/test-mode).
export type CreemMode = 'test' | 'live'
export const CREEM_BASES: Record<CreemMode, string> = { test: 'https://test-api.creem.io', live: 'https://api.creem.io' }
export const CREEM_TEST_KEY_PREFIX = 'creem_test_'

/** CREEM is not configured for the chosen mode: checkout refuses to start (fail closed). Never carries a key value. */
export class CreemConfigError extends Error {}

const normBase = (b: string): string => b.trim().replace(/\/+$/, '')

/**
 * CREEM_MODE=live|test wins when set (any other value refuses, so a typo never silently picks a mode). Unset: live when
 * CREEM_API_BASE is the live API (https://api.creem.io, trailing slash allowed), else test.
 */
export function creemMode(): CreemMode {
  const explicit = envOptional('CREEM_MODE')
  if (explicit !== undefined) {
    const raw = explicit.trim().toLowerCase()
    if (raw === 'test' || raw === 'live') return raw
    throw new CreemConfigError(`CREEM_MODE must be "test" or "live" (got "${raw.slice(0, 20)}")`)
  }
  const base = envOptional('CREEM_API_BASE')
  return base && normBase(base) === CREEM_BASES.live ? 'live' : 'test'
}

export interface CreemConfig {
  mode: CreemMode
  base: string
  apiKey: string
}

/**
 * Base URL and key for the current mode. Names read:
 * - live: key CREEM_API_KEY_LIVE ?? CREEM_API_KEY; base always https://api.creem.io. A missing key, or a creem_test_ key,
 *   refuses (fail closed). So the three-line server .env (CREEM_API_BASE=https://api.creem.io, CREEM_API_KEY=<live key>,
 *   CREEM_WEBHOOK_SECRET) is live with no other lines.
 * - test: key CREEM_API_KEY_TEST ?? CREEM_API_KEY; base CREEM_API_BASE ?? https://test-api.creem.io (tests point it at a
 *   fake). An explicit CREEM_MODE=test with the live base refuses.
 */
export function creemConfig(): CreemConfig {
  const mode = creemMode()
  if (mode === 'live') {
    const apiKey = envOptional('CREEM_API_KEY_LIVE') ?? envOptional('CREEM_API_KEY')
    if (!apiKey) throw new CreemConfigError('CREEM live mode: no live API key (CREEM_API_KEY_LIVE or CREEM_API_KEY); refusing to start a checkout')
    if (apiKey.startsWith(CREEM_TEST_KEY_PREFIX)) throw new CreemConfigError('CREEM live mode: the API key is a test key (creem_test_); refusing')
    return { mode, base: CREEM_BASES.live, apiKey }
  }
  const apiKey = envOptional('CREEM_API_KEY_TEST') ?? envOptional('CREEM_API_KEY')
  if (!apiKey) throw new CreemConfigError('CREEM test mode: no API key (CREEM_API_KEY_TEST or CREEM_API_KEY)')
  const base = normBase(envOptional('CREEM_API_BASE') ?? CREEM_BASES.test)
  if (base === CREEM_BASES.live) throw new CreemConfigError('CREEM_MODE=test but CREEM_API_BASE is the live API; refusing')
  return { mode, base, apiKey }
}

/** Webhook signing secret of the current mode: CREEM_WEBHOOK_SECRET_LIVE ?? CREEM_WEBHOOK_SECRET in live;
 *  CREEM_WEBHOOK_SECRET_TEST ?? CREEM_WEBHOOK_SECRET in test. */
export function creemWebhookSecret(): string | undefined {
  try {
    return creemMode() === 'live'
      ? (envOptional('CREEM_WEBHOOK_SECRET_LIVE') ?? envOptional('CREEM_WEBHOOK_SECRET'))
      : (envOptional('CREEM_WEBHOOK_SECRET_TEST') ?? envOptional('CREEM_WEBHOOK_SECRET'))
  } catch {
    return undefined // bad CREEM_MODE: no secret, so the webhook answers 503 (fail closed)
  }
}
