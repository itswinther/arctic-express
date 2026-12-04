// The analyst's decision on a case (finding #16): stored with the run record so it survives a reload.
// data/runtime/decisions/<id>.json (gitignored). The decision is a person's, recorded as given; the agent never makes one.
// Train round: a decision belongs to whoever made it. Local (operator) decisions live in <id>.json and are never shown
// through the tunnel; a public browser's decision lives in <id>.<hash of its owner>.json and only that browser sees it.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CaseDecision, DecisionKind } from '../shared/contract.ts'
import { validRunId } from './persist.ts'
import { decisionOwner } from './session.ts'

export const DECISION_KINDS: readonly DecisionKind[] = ['approve', 'request_info', 'escalate_edd', 'reject']
const NOTE_MAX = 1000

export function decisionsDir(): string {
  return process.env.TERVAS_DECISIONS_DIR ?? join(process.cwd(), 'data', 'runtime', 'decisions')
}

export function isDecisionKind(x: unknown): x is DecisionKind {
  return typeof x === 'string' && (DECISION_KINDS as readonly string[]).includes(x)
}

/** <id>.json for the local operator; <id>.<owner hash>.json for one public browser (or buyer). */
function decisionFile(id: string, owner: string | undefined): string {
  const suffix = owner ? `.${createHash('sha256').update(owner).digest('hex').slice(0, 32)}` : ''
  return join(decisionsDir(), `${id}${suffix}.json`)
}

/** The decision this requester made: through the tunnel only this browser's own, locally the operator's. */
export function loadDecision(id: string, owner: string | undefined = decisionOwner()): CaseDecision | null {
  if (!validRunId(id)) return null
  const file = decisionFile(id, owner)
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
 * committed case under data/cases/; `publicRequest` whether it came through the Cloudflare tunnel; `owner` the public
 * browser (default: this request's visitor session). A public decision is stored for its owner only, so no visitor
 * ever sees another's, on the frozen demo cases included; a public request with no owner may not write a frozen case.
 */
export function recordDecision(
  id: string,
  body: unknown,
  ctx: { exists: boolean; frozen: boolean; publicRequest: boolean; owner?: string; now?: Date },
): DecisionResult {
  if (!validRunId(id)) return { ok: false, status: 400, error: 'not a valid verification id' }
  if (!ctx.exists) return { ok: false, status: 404, error: 'not found' }
  const owner = ctx.publicRequest ? (ctx.owner ?? decisionOwner()) : undefined
  if (ctx.frozen && ctx.publicRequest && !owner) return { ok: false, status: 403, error: 'decisions on the demo cases need a browser session' }
  const b = (body && typeof body === 'object' ? body : {}) as { decision?: unknown; note?: unknown }
  if (!isDecisionKind(b.decision)) return { ok: false, status: 400, error: `decision must be one of ${DECISION_KINDS.join(', ')}` }
  if (b.note !== undefined && b.note !== null && typeof b.note !== 'string') return { ok: false, status: 400, error: 'note must be text' }
  if (typeof b.note === 'string' && b.note.length > NOTE_MAX) return { ok: false, status: 400, error: `note must be at most ${NOTE_MAX} characters` }
  const note = typeof b.note === 'string' ? b.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) : ''
  const d: CaseDecision = {
    verificationId: id,
    decision: b.decision,
    at: (ctx.now ?? new Date()).toISOString(),
    by: owner ? 'you' : 'the analyst',
    ...(note ? { note } : {}),
  }
  const dir = decisionsDir()
  mkdirSync(dir, { recursive: true })
  const file = decisionFile(id, owner)
  writeFileSync(`${file}.tmp`, JSON.stringify(d, null, 2))
  renameSync(`${file}.tmp`, file)
  return { ok: true, decision: d }
}
