// The single ⓘ "About this data" panel (brief section 4, owner rule 11:18): one per page. Its entry carries one number;
// sources, method, model, call counts and cost vs price live inside it and nowhere else on the screen.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import {
  CREDIT_PACK,
  CREDITS_PER_VERIFICATION,
  type AgentStep,
  type CaseAudit,
  type Layer,
  type MerchantMonitor,
  type MonitoringUsage,
  type RegisterCheck,
  type Verification,
} from '../../../shared/contract'
import { getAudit, getCredits } from '../lib/api'
import { fmtCount, fmtDate, fmtEur } from '../lib/format'
import '../styles/about.css'

type AboutCtx = { isOpen: boolean; focus: string | null; open: (focus?: string) => void; close: () => void }
const Ctx = createContext<AboutCtx>({ isOpen: false, focus: null, open: () => {}, close: () => {} })

export function AboutDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ isOpen: boolean; focus: string | null }>({ isOpen: false, focus: null })
  const { pathname } = useLocation()
  useEffect(() => setState({ isOpen: false, focus: null }), [pathname])
  const open = useCallback((focus?: string) => setState({ isOpen: true, focus: focus ?? null }), [])
  const close = useCallback(() => setState((s) => ({ ...s, isOpen: false })), [])
  const value = useMemo(() => ({ ...state, open, close }), [state, open, close])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useAbout = () => useContext(Ctx)

/** Only http(s) links from captured data become anchors; anything else is shown as text. */
export function safeHref(url: string): string | undefined {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}

function Glyph() {
  return (
    <svg className="about-glyph" viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.25" y="8.5" width="1.5" height="6" rx="0.75" fill="currentColor" />
      <circle cx="10" cy="6" r="1" fill="currentColor" />
    </svg>
  )
}

/** Entry (one number, e.g. "12 captures") plus the drawer. Place once per page. */
export function AboutData({ entry, children, className }: { entry: string; children: ReactNode; className?: string }) {
  const { isOpen, focus, open, close } = useAbout()
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        close()
        opener.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    const target = focus ? panel.current?.querySelector<HTMLElement>(`[data-about-id="${CSS.escape(focus)}"]`) : null
    if (target) {
      target.scrollIntoView({ block: 'start' })
      target.classList.add('is-focus')
      setTimeout(() => target.classList.remove('is-focus'), 1600)
    }
    panel.current?.focus()
    return () => window.removeEventListener('keydown', onKey, true)
  }, [isOpen, focus, close])

  return (
    <>
      <button ref={opener} type="button" className={`about-entry ${className ?? ''}`} onClick={() => open()} aria-haspopup="dialog">
        <Glyph />
        <span className="num">{entry}</span>
      </button>
      <div className={`about-scrim${isOpen ? ' is-open' : ''}`} onClick={close} aria-hidden />
      <aside
        ref={panel}
        className={`about-panel${isOpen ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="About this data"
        tabIndex={-1}
        inert={!isOpen}
      >
        <header className="about-head">
          <h2>About this data</h2>
          <button type="button" className="about-close" onClick={close} aria-label="Close">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="about-body">{children}</div>
      </aside>
    </>
  )
}

export function AboutSection({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="about-section" data-about-id={id}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function SourceLink({ url, date }: { url: string; date?: string }) {
  const href = safeHref(url)
  return (
    <li className="about-source">
      {date && <span className="about-date num">{fmtDate(date)}</span>}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer noopener">
          {url}
        </a>
      ) : (
        <span>{url}</span>
      )}
    </li>
  )
}

/** A capture of the company's site (finding #4). Time Machine is an API, so there is no archive page to link: the
 *  capture's own stored text is shown under its date, and the only link is the site as it is today, labelled so. */
const uniq = (xs: (string | undefined)[]) => xs.filter((x, i, a): x is string => !!x?.trim() && a.indexOf(x) === i)
/** What the capture said. A non-English site: the English gloss first, the site's own words (and its page title) under it,
 *  quietly. Captures frozen before the gloss existed have no `businessDescriptionOriginal` and show their text as before. */
function captureText(layer?: Layer): { said: string[]; original: string[] } {
  if (!layer) return { said: [], original: [] }
  const { businessDescription: desc, businessDescriptionOriginal: orig } = layer.facts
  if (orig && orig !== desc) return { said: uniq([desc]), original: uniq([orig, layer.title]) }
  return { said: uniq([layer.title, desc]), original: [] }
}

const flat = (l: Layer) => {
  const t = captureText(l)
  return [...t.said, ...t.original].join(' | ')
}
const sameText = (a: Layer, b: Layer) => flat(a) === flat(b)

function CaptureSource({ url, date, layer, same }: { url: string; date?: string; layer?: Layer; same?: boolean }) {
  const href = safeHref(url)
  const { said, original } = same ? { said: [], original: [] } : captureText(layer)
  return (
    <li className="about-source is-capture">
      {date && <span className="about-date num">{fmtDate(date)}</span>}
      <div className="about-capture">
        {same && <p className="about-capture-text is-same">Same text as the capture before</p>}
        {said.length > 0 && (
          <p className="about-capture-text">
            {said.map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </p>
        )}
        {original.length > 0 && (
          <p className="about-capture-text is-original" aria-label="The site's own words">
            {original.map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </p>
        )}
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener" aria-label={`${url}, the live site today (not the capture)`} title={url}>
            live site today
          </a>
        ) : (
          <span>{url}</span>
        )}
      </div>
    </li>
  )
}

const STEP_WORD: Record<AgentStep, string> = {
  history: 'Reading the web history',
  extract: 'Reading each capture',
  compare: 'Comparing captures',
  adverse_media: 'Adverse media search',
  register: 'Regulator register lookup',
  memo: 'Writing the memo',
  charge: 'Charging the credit',
  done: 'Finishing',
  error: 'Stopped',
}

const VIA_WORD = { webhook: 'webhook from Keenable', check_now: 'Check now', replay: 'recorded replay (dev)' } as const

function fmtStamp(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

/** Keenable Monitors after approval: the monitor, how results reach us, and every check it ran. */
function MonitorAbout({ m }: { m: MerchantMonitor }) {
  const href = safeHref(m.url)
  return (
    <AboutSection title="Watching after approval (Keenable Monitors)" id="monitor">
      <dl className="about-dl is-wide">
        <dt>Monitor</dt>
        <dd className="mono">{m.monitorId}</dd>
        <dt>Watched page</dt>
        <dd className="mono about-wrap">
          {href ? (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {m.url}
            </a>
          ) : (
            m.url
          )}
        </dd>
        <dt>Watching since</dt>
        <dd className="mono">{fmtStamp(m.since)}</dd>
        <dt>Status</dt>
        <dd>{m.status === 'active' ? 'Active' : m.status === 'paused' ? 'Paused' : 'Disabled'}</dd>
        <dt>Webhook</dt>
        <dd>{m.webhook ? 'On: Keenable sends signed change events' : 'Off: results are read when a check runs'}</dd>
        <dt>For case</dt>
        <dd className="mono about-wrap">{m.verificationId}</dd>
        {m.billing && (
          <>
            <dt>Billing</dt>
            <dd>
              {m.billing.meter === 'creem' ? 'Billed through CREEM meter' : 'Recorded on the local meter'}, <span className="mono">{fmtDate(m.billing.at)}</span>
            </dd>
          </>
        )}
      </dl>
      <ol className="about-checks">
        {m.checks.length === 0 && <li className="about-text">No check has run yet.</li>}
        {m.checks.map((c, i) => (
          <li key={`${c.at}-${i}`} className={`about-check${c.changed ? ' is-changed' : ''}`}>
            <div className="about-check-head">
              <span className="about-date num">{fmtStamp(c.at)}</span>
              <span className="about-check-result">{c.changed ? 'Changed' : 'No change'}</span>
              <span className="about-check-via">via {VIA_WORD[c.via] ?? c.via}</span>
            </div>
            {c.summary && <p className="about-text">{c.summary}</p>}
            {!!c.removed?.length && (
              <p className="about-diff">
                <span className="about-quote-label">Removed</span>
                {c.removed.join(' … ')}
              </p>
            )}
            {!!c.added?.length && (
              <p className="about-diff">
                <span className="about-quote-label">Added</span>
                {c.added.join(' … ')}
              </p>
            )}
          </li>
        ))}
      </ol>
      {m.findings.length > 0 && (
        <ol className="about-findings">
          {m.findings.map((f) => (
            <li key={f.id} data-about-id={f.id} className="about-finding">
              <div className="about-finding-head">
                <span className="mono about-id">{f.id.split(':').pop()}</span>
                <span className="about-finding-title">{f.title}</span>
                <span className="about-date num">{fmtDate(f.at)}</span>
              </div>
              <ul className="about-sources">
                {f.sources.map((s, i) => (
                  <SourceLink key={i} url={s.url} date={s.capturedAt ?? s.publishedAt} />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </AboutSection>
  )
}

/** Short register name for the case line: the first acronym ("FCA", "FIN-FSA", "EBA"), else the register's full name. */
export function registerShort(r: RegisterCheck): string {
  const acr = r.register.split(/[\s/(),]+/).find((t) => /^[A-Z][A-Z-]{2,}$/.test(t))
  return acr ?? r.register
}

/** One quiet line for the case facts: "FCA: no register match", "FIN-FSA: authorised (FRN 123456)", "not needed (…)". */
export function registerLine(r: RegisterCheck): string {
  const reg = registerShort(r)
  switch (r.status) {
    case 'authorised':
      return `${reg}: authorised${r.referenceNumber ? ` (${reg === 'FCA' ? 'FRN' : 'ref.'} ${r.referenceNumber})` : ''}`
    case 'warning':
      return `${reg}: on the warning list`
    case 'not_found':
      return `${reg}: no register match`
    case 'not_applicable':
      return 'not needed (not a regulated business)'
    default:
      return 'not checked (no register reachable)'
  }
}

const REGISTER_WORD: Record<RegisterCheck['status'], string> = {
  authorised: 'Authorised',
  warning: 'Warning list entry',
  not_found: 'No register match',
  not_applicable: 'Not needed: not a regulated business',
  not_checked: 'Not checked: no register reachable',
}

/** The agent's own register lookup. Informational: it never changes the risk band. */
function RegisterAbout({ r }: { r: RegisterCheck }) {
  return (
    <AboutSection title="Regulator register (the agent's follow-up)" id="register">
      <p className="about-text">{r.summary}</p>
      <dl className="about-dl is-wide about-gap">
        <dt>Register</dt>
        <dd>{r.register}</dd>
        <dt>Jurisdiction</dt>
        <dd className="mono">{r.jurisdiction}</dd>
        <dt>Result</dt>
        <dd>{REGISTER_WORD[r.status]}</dd>
        {r.entityName && (
          <>
            <dt>Name on the register</dt>
            <dd>{r.entityName}</dd>
          </>
        )}
        {r.referenceNumber && (
          <>
            <dt>Reference number</dt>
            <dd className="mono">{r.referenceNumber}</dd>
          </>
        )}
        <dt>Looked up</dt>
        <dd className="mono">{fmtStamp(r.checkedAt)}</dd>
      </dl>
      {r.sources.length > 0 && (
        <ul className="about-sources">
          {r.sources.map((s, i) => (
            <SourceLink key={i} url={s.url} date={s.capturedAt ?? s.publishedAt} />
          ))}
        </ul>
      )}
      <p className="about-text about-gap">Informational: the register lookup does not change the risk band.</p>
    </AboutSection>
  )
}

// 'verda-api' is the server's newer source (server/clients/usage.ts); the contract may not list it yet.
const VERDA_PRICE_WORD: Record<string, string> = { 'verda-api': 'from the Verda API', 'list-price': 'list price', assumed: 'assumed' }

/** Monitoring usage this month from GET /api/credits (CREEM usage meter); null until it answers or when absent. */
/** The evidence fingerprint (GET /api/verify/:id/audit), read each time the panel opens so it follows a new decision.
 *  State: this browser's latest decision against the record as it is now, else the stored fingerprint against now. */
function AuditAbout({ id }: { id: string }) {
  const { isOpen } = useAbout()
  const [a, setA] = useState<CaseAudit | null | 'error'>(null)
  useEffect(() => {
    if (!isOpen) return
    let alive = true
    getAudit(id).then((r) => alive && setA(r.ok ? r.data : 'error'))
    return () => void (alive = false)
  }, [id, isOpen])
  if (!a) return null
  if (a === 'error')
    return (
      <AboutSection title="Audit trail" id="audit">
        <p className="about-text">Evidence fingerprint: could not be read.</p>
      </AboutSection>
    )
  const last = a.decisions.at(-1)
  const matches = last && last.matchesCurrent !== null ? last.matchesCurrent : a.matches
  const changed = last && last.matchesCurrent !== null ? 'changed since the decision' : 'changed since the check'
  return (
    <AboutSection title="Audit trail" id="audit">
      <p className="about-text" data-evidence-hash={a.evidenceHash}>
        Evidence fingerprint: <span className="mono" title={a.evidenceHash}>{a.evidenceHash.slice(0, 12)}…</span> ·{' '}
        <span className={matches ? undefined : 'about-incomplete-k'}>{matches ? 'matches' : changed}</span>
      </p>
      <p className="about-text about-gap">
        The fingerprint is a SHA-256 of everything shown on this case, recorded with each decision, so an auditor can prove
        what the analyst saw.
      </p>
    </AboutSection>
  )
}

function useMonitoringUsage(): MonitoringUsage | null {
  const [u, setU] = useState<MonitoringUsage | null>(null)
  useEffect(() => {
    let alive = true
    getCredits().then((r) => alive && r.ok && setU(r.data.monitoring ?? null))
    return () => void (alive = false)
  }, [])
  return u
}

function monitoringLine(u: MonitoringUsage): string {
  const meter = u.meter === 'creem' ? `CREEM usage meter${u.meterId ? ` ${u.meterId}` : ''}` : 'local usage meter'
  const parts = [`${fmtCount(u.merchants, 'merchant')} this month`, `${fmtEur(u.priceEurPerMerchantMonth)} per merchant per month`, meter]
  if (u.pending) parts.push(`${fmtCount(u.pending, 'event')} pending`)
  if (u.invoicedOn === 'metered_only') parts.push('metered; invoiced on the Platform plan')
  else if (u.invoicedOn === 'platform_plan') parts.push('invoiced on the Platform plan')
  return parts.join(' · ')
}

/** Everything behind the ⓘ for one verification: findings with their sources, captures, method, model, calls, cost vs price. */
export function VerificationAbout({
  v,
  monitor,
  notChecked = [],
}: {
  v: Verification
  monitor?: MerchantMonitor | null
  /** Checks that could not run on this site, with the reason (critic 4: off the list, named here). */
  notChecked?: { name: string; reason: string }[]
}) {
  const e = v.economics
  // Price shown is today's price per check from CREDIT_PACK (frozen cases stored the price of their day).
  const price = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION
  const margin = price > 0 ? Math.round(((price - e.costEur) / price) * 100) : null
  const findings = [...v.flags].sort((a, b) => a.at.localeCompare(b.at))
  const layerAt = (iso: string) => v.layers.find((l) => l.capturedAt === iso)
  const usage = useMonitoringUsage()
  return (
    <>
      {notChecked.length > 0 && (
        <AboutSection title="Not checked">
          <p className="about-text">The site gave nothing to compare for these checks, so they did not run. Check them in the company register.</p>
          <div data-not-checked>
            {notChecked.map((n) => (
              <p key={n.name} className="about-text">
                {n.name}: {n.reason}
              </p>
            ))}
          </div>
        </AboutSection>
      )}
      <AboutSection title="Sources per finding">
        {findings.length === 0 && <p className="about-text">No findings in this check.</p>}
        <ol className="about-findings">
          {findings.map((f) => (
            <li key={f.id} data-about-id={f.id} className="about-finding">
              <div className="about-finding-head">
                <span className="mono about-id">{f.id.split(':').pop()}</span>
                <span className="about-finding-title">{f.title}</span>
                <span className="about-date num">{fmtDate(f.at)}</span>
              </div>
              <ul className="about-sources">
                {f.sources.map((s, i) =>
                  s.capturedAt ? (
                    <CaptureSource key={i} url={s.url} date={s.capturedAt} layer={layerAt(s.capturedAt)} />
                  ) : (
                    <SourceLink key={i} url={s.url} date={s.publishedAt} />
                  ),
                )}
              </ul>
              {f.sources.some((s) => s.quote) && (
                <p className="about-quote">
                  <span className="about-quote-label">Text on the source</span>
                  {f.sources.find((s) => s.quote)?.quote}
                </p>
              )}
            </li>
          ))}
        </ol>
      </AboutSection>

      {v.register && <RegisterAbout r={v.register} />}

      {!!v.incomplete?.length && (
        <AboutSection title="Not fully checked" id="incomplete">
          <p className="about-text">These parts could not be read after retries. Their checks read Review, never Passed.</p>
          <ul className="about-incomplete">
            {v.incomplete.map((g, i) => (
              <li key={i}>
                <span className="about-incomplete-k">{g.check ?? STEP_WORD[g.step] ?? g.step}</span>
                <span className="about-text">{g.message}</span>
              </li>
            ))}
          </ul>
        </AboutSection>
      )}

      {monitor && <MonitorAbout m={monitor} />}

      <AboutSection title={`Captures read (${fmtCount(v.layers.length, 'capture')})`}>
        <ul className="about-sources">
          {v.layers.map((l, i) => (
            <CaptureSource key={l.id} url={l.url} date={l.capturedAt} layer={l} same={i > 0 && sameText(l, v.layers[i - 1])} />
          ))}
        </ul>
      </AboutSection>

      <AboutSection title="Method">
        <p className="about-text">
          {v.historySource === 'time-machine'
            ? 'Every capture Keenable Time Machine holds for the domain is read, oldest first.'
            : 'Time Machine had no captures, so dated Keenable search results stand in for them.'}{' '}
          The company's own facts are extracted from each capture and compared with the one before: business line, company
          name, address and team. Keenable search looks for regulator warnings and adverse press. The newest capture is
          checked for Terms, Privacy Policy and pricing. A finding with high severity marks its check Failed; medium or low
          marks it Review. The agent raises findings only; a person approves or rejects.
        </p>
        <p className="about-text about-gap">Search results vary between runs; repeat runs are in evidence/repeat-*.json.</p>
      </AboutSection>

      <AboutSection title="Model">
        <dl className="about-dl">
          <dt>Memo written by</dt>
          <dd className="mono">{v.model}</dd>
          <dt>Inference</dt>
          <dd>Verda</dd>
          <dt>Checked</dt>
          <dd className="mono">{fmtDate(v.completedAt ?? v.requestedAt)}</dd>
        </dl>
      </AboutSection>

      <AuditAbout id={v.id} />

      <AboutSection title="Calls">
        <dl className="about-dl">
          <dt>Keenable Time Machine</dt>
          <dd className="num">{fmtCount(e.timeMachineCalls)}</dd>
          <dt>Keenable search and fetch</dt>
          <dd className="num">{fmtCount(e.keenableCalls)}</dd>
          <dt>Verda tokens in / out</dt>
          <dd className="num">
            {fmtCount(e.verdaPromptTokens)} / {fmtCount(e.verdaCompletionTokens)}
          </dd>
        </dl>
      </AboutSection>

      <AboutSection title="Cost vs price">
        <dl className="about-dl">
          <dt>Our cost for this check</dt>
          <dd className="num">{fmtEur(e.costEur)}</dd>
          {e.verdaPriceSource && (
            <>
              <dt>Verda price</dt>
              <dd>{VERDA_PRICE_WORD[e.verdaPriceSource as string] ?? e.verdaPriceSource}</dd>
            </>
          )}
          <dt>Price (1 CREEM credit)</dt>
          <dd className="num">{fmtEur(price)}</dd>
          {margin !== null && (
            <>
              <dt>Margin</dt>
              <dd className="num">{margin} %</dd>
            </>
          )}
        </dl>
        {usage && (
          <p className="about-text about-gap" data-monitoring-usage>
            Monitoring: {monitoringLine(usage)}
          </p>
        )}
      </AboutSection>
    </>
  )
}
