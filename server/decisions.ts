// The analyst's decision on a case (finding #16): stored with the run record so it survives a reload.
// data/runtime/decisions/<id>.json (gitignored). The decision is a person's, recorded as given; the agent never makes one.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CaseDecision, DecisionKind } from '../shared/contract.ts'
import { validRunId } from './persist.ts'

export const DECISION_KINDS: readonly DecisionKind[] = ['approve', 'request_info', 'escalate_edd', 'reject']
const NOTE_MAX = 1000

export function decisionsDir(): string {
  return process.env.TERVAS_DECISIONS_DIR ?? join(process.cwd(), 'data', 'runtime', 'decisions')
}

export function isDecisionKind(x: unknown): x is DecisionKind {
  return typeof x === 'string' && (DECISION_KINDS as readonly string[]).includes(x)
}

export function loadDecision(id: string): CaseDecision | null {
  if (!validRunId(id)) return null
  const file = join(decisionsDir(), `${id}.json`)
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as CaseDecision
  } catch {
    return null
  }
}

export type DecisionResult = { ok: true; decision: CaseDecision } | { ok: false; status: 400 | 403 | 404; error: string }

/**
 * Validate and store (replace) a decision. `exists` says whether the verification is known; `frozen` whether it is a
 * committed case under data/cases/; `publicRequest` whether it came through the Cloudflare tunnel. Public visitors may
 * not change what judges see on the frozen cases; local requests may always write.
 */
export function recordDecision(
  id: string,
  body: unknown,
  ctx: { exists: boolean; frozen: boolean; publicRequest: boolean; now?: Date },
): DecisionResult {
  if (!validRunId(id)) return { ok: false, status: 400, error: 'not a valid verification id' }
  if (!ctx.exists) return { ok: false, status: 404, error: 'not found' }
  if (ctx.frozen && ctx.publicRequest) return { ok: false, status: 403, error: 'decisions on the demo cases can only be recorded locally' }
  const b = (body && typeof body === 'object' ? body : {}) as { decision?: unknown; note?: unknown }
  if (!isDecisionKind(b.decision)) return { ok: false, status: 400, error: `decision must be one of ${DECISION_KINDS.join(', ')}` }
  if (b.note !== undefined && b.note !== null && typeof b.note !== 'string') return { ok: false, status: 400, error: 'note must be text' }
  if (typeof b.note === 'string' && b.note.length > NOTE_MAX) return { ok: false, status: 400, error: `note must be at most ${NOTE_MAX} characters` }
  const note = typeof b.note === 'string' ? b.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) : ''
  const d: CaseDecision = {
    verificationId: id,
    decision: b.decision,
    at: (ctx.now ?? new Date()).toISOString(),
    by: 'the analyst',
    ...(note ? { note } : {}),
  }
  const dir = decisionsDir()
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${id}.json`)
  writeFileSync(`${file}.tmp`, JSON.stringify(d, null, 2))
  renameSync(`${file}.tmp`, file)
  return { ok: true, decision: d }
}
