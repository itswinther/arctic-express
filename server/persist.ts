// Finished verifications on disk, so /cases/<id> still opens after the 30-minute in-memory TTL or an API restart.
// data/runtime/ is gitignored. Files are written as served (already scrubbed by the pipeline).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'

/** `v_<domain>_<yyyymmddhhmm>` with an optional `_<n>` suffix; nothing else may become a file name. */
const ID_RE = /^v_[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?_\d{12}(?:_\d{1,4})?$/

export function validRunId(id: string): boolean {
  return ID_RE.test(id) && !id.includes('..')
}

export function verificationsDir(): string {
  return process.env.TERVAS_VERIFICATIONS_DIR ?? join(process.cwd(), 'data', 'runtime', 'verifications')
}

export function saveVerification(v: Verification): boolean {
  if (!validRunId(v.id)) return false
  const dir = verificationsDir()
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${v.id}.json`)
  writeFileSync(`${file}.tmp`, JSON.stringify(v, null, 2))
  renameSync(`${file}.tmp`, file)
  return true
}

export function loadVerification(id: string): Verification | undefined {
  if (!validRunId(id)) return undefined
  const file = join(verificationsDir(), `${id}.json`)
  if (!existsSync(file)) return undefined
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Verification
  } catch {
    return undefined
  }
}
