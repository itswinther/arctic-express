// The single ⓘ "About this data" panel (brief section 4, owner rule 11:18): one per page. Its entry carries one number;
// sources, method, model, call counts and cost vs price live inside it and nowhere else on the screen.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION, type AgentStep, type MerchantMonitor, type Verification } from '../../../shared/contract'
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

/** Everything behind the ⓘ for one verification: findings with their sources, captures, method, model, calls, cost vs price. */
export function VerificationAbout({ v, monitor }: { v: Verification; monitor?: MerchantMonitor | null }) {
  const e = v.economics
  // Price shown is today's price per check from CREDIT_PACK (frozen cases stored the price of their day).
  const price = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION
  const margin = price > 0 ? Math.round(((price - e.costEur) / price) * 100) : null
  const findings = [...v.flags].sort((a, b) => a.at.localeCompare(b.at))
  return (
    <>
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
                {f.sources.map((s, i) => (
                  <SourceLink key={i} url={s.url} date={s.capturedAt ?? s.publishedAt} />
                ))}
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
          {v.layers.map((l) => (
            <SourceLink key={l.id} url={l.url} date={l.capturedAt} />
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
          <dt>Price (1 CREEM credit)</dt>
          <dd className="num">{fmtEur(price)}</dd>
          {margin !== null && (
            <>
              <dt>Margin</dt>
              <dd className="num">{margin} %</dd>
            </>
          )}
        </dl>
      </AboutSection>
    </>
  )
}
