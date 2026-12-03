// Loads .env once (Node >= 21 has process.loadEnvFile). Never log values.
import { existsSync } from 'node:fs'
import { join } from 'node:path'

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
