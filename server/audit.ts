// Tamper-evident audit trail (train round). The evidence fingerprint is a SHA-256 over a canonical JSON of everything
// the analyst sees on a case: the captures (date, URL, facts), the flags with their sources, the risk band, the memo, the
// register lookup, any recorded gaps, the model id and the completion time. It is stored on a finished Verification
// (evidenceHash) and with every decision, so an auditor can recompute it and prove what the analyst saw when deciding.
// Frozen cases (data/cases/, evidence/runs/) carry no stored hash: it is computed on read, and those files are never rewritten.
import { createHash } from 'node:crypto'
import type { CaseAudit, CaseDecision, Verification } from '../shared/contract.ts'

/** Bumped whenever the set of hashed fields changes, so an old fingerprint is never compared against a new definition. */
export const EVIDENCE_SCHEME = 'tervas-evidence-v1'

/** JSON with object keys sorted at every level, arrays in order, no whitespace; undefined values are left out (as JSON does). */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) return 'null'
    return JSON.stringify(value) ?? 'null'
  }
  if (Array.isArray(value)) return `[${value.map((x) => (x === undefined || typeof x === 'function' ? 'null' : canonicalJson(x))).join(',')}]`
  const obj = value as Record<string, unknown>
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined && typeof obj[k] !== 'function')
    .sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`
}

/** The evidence the analyst sees on a case, and nothing else (no economics, credits, requestedAt or label). */
export function evidenceOf(v: Verification): unknown {
  return {
    scheme: EVIDENCE_SCHEME,
    domain: v.domain,
    companyName: v.companyName,
    historySource: v.historySource,
    layers: (v.layers ?? []).map((l) => ({ capturedAt: l.capturedAt, url: l.url, facts: l.facts })),
    flags: (v.flags ?? []).map((f) => ({
      id: f.id,
      kind: f.kind,
      severity: f.severity,
      at: f.at,
      title: f.title,
      detail: f.detail,
      before: f.before,
      after: f.after,
      sources: f.sources,
    })),
    riskBand: v.riskBand,
    memo: v.memo,
    register: v.register,
    incomplete: v.incomplete,
    model: v.model,
    completedAt: v.completedAt,
  }
}

/** SHA-256 (hex) of the canonical evidence JSON. */
export function evidenceHash(v: Verification): string {
  return createHash('sha256').update(canonicalJson(evidenceOf(v)), 'utf8').digest('hex')
}

/** The audit view of one case for the caller: the stored fingerprint (or one computed on read), the fingerprint of the
 *  record as it is now, and the caller's own decisions with the fingerprint each was made against. */
export function auditOf(v: Verification, decisions: CaseDecision[]): CaseAudit {
  const recomputedHash = evidenceHash(v)
  const stored = typeof v.evidenceHash === 'string' && v.evidenceHash ? v.evidenceHash : undefined
  return {
    id: v.id,
    evidenceHash: stored ?? recomputedHash,
    hashSource: stored ? 'stored' : 'computed_on_read',
    recomputedHash,
    matches: (stored ?? recomputedHash) === recomputedHash,
    decisions: decisions.map((d) => ({
      decision: d.decision,
      at: d.at,
      evidenceHash: d.evidenceHash ?? null,
      matchesCurrent: d.evidenceHash ? d.evidenceHash === recomputedHash : null,
    })),
  }
}
