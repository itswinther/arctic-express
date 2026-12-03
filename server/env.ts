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
