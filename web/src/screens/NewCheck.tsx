// Credits line + "New check" field (brief section 5): "19 CREEM credits · €1.50 per check · Buy 20 for €30 + VAT", "Run check (1 credit)",
// and when the balance is empty the button becomes "Buy 20 checks · €30 + VAT" (CREEM checkout; the number is the buyer's choice).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CREDIT_PACK, CREDIT_PURCHASE, CREDITS_PER_VERIFICATION, PORTFOLIO_SWEEP } from '../../../shared/contract'
import { getCredits, startCheckout, startVerify } from '../lib/api'
import { signInHref } from './session'
import { fmtCount, fmtEur } from '../lib/format'

const PER_CHECK = CREDIT_PACK.priceEur / CREDIT_PACK.credits

export function useCredits(refreshKey: unknown) {
  const [balance, setBalance] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    const load = () => getCredits().then((r) => alive && r.ok && setBalance(r.data.balance))
    void load()
    window.addEventListener('tervas:credits', load) // sign-in / sign-out changes whose credits these are
    return () => {
      alive = false
      window.removeEventListener('tervas:credits', load)
    }
  }, [refreshKey])
  return [balance, setBalance] as const
}

/** "20 CREEM credits · €1.50 per check" and the CREEM checkout one click away: "Buy 20 for €30 + VAT" (finding #1). */
export function CreditsLine({ balance }: { balance: number | null }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const n = CREDIT_PURCHASE.defaultCredits // any other number: the box on /pricing
  if (balance === null) return null
  const buy = async () => {
    setBusy(true)
    await buyPack(setError, n)
    setBusy(false)
  }
  return (
    <span className="credits num" data-credits data-empty={balance < CREDITS_PER_VERIFICATION || undefined}>
      <span>
        {fmtCount(Math.max(0, balance), 'CREEM credit')} · {fmtEur(PER_CHECK)} per check
      </span>
      <button type="button" className="credits-buy" onClick={() => void buy()} disabled={busy} aria-busy={busy} data-buy-pack>
        {busy ? 'Opening CREEM…' : `Buy ${fmtCount(n)} for ${fmtEur(n * PER_CHECK)} + VAT`}
      </button>
      {error && (
        <span className="credits-error" role="alert">
          {error}
        </span>
      )}
    </span>
  )
}

/** 429 from POST /api/verify on the public site: one line where the run would start. */
export function rateLimitedLine(retryAfterS?: number): string {
  const min = Math.max(1, Math.ceil((retryAfterS ?? 60) / 60))
  return `Too many new checks from this connection. Try again in ${min} min.`
}

/** How many checks to buy (CREDIT_PURCHASE range); CREEM adds VAT on top at checkout. With `label`, the box carries a
 *  visible label above it (the pricing page); without, its label is for screen readers only. */
export function CreditCount({ value, onChange, label }: { value: number; onChange: (n: number) => void; label?: string }) {
  const { minCredits: lo, maxCredits: hi } = CREDIT_PURCHASE
  // The box keeps what is typed (so "12" can be typed through "1"); a number in range updates the price at once, and
  // leaving the box puts an out-of-range number back in range, never silently while typing.
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const n = Math.round(Number(text))
  const out = text !== '' && (!Number.isFinite(n) || n < lo || n > hi)
  const input = (
    <input
      className="credits-count num"
      type="number"
      min={lo}
      max={hi}
      step={1}
      value={text}
      aria-label={label ? undefined : `Checks to buy (${lo}-${hi})`}
      aria-invalid={out || undefined}
      onChange={(e) => {
        setText(e.target.value)
        const v = Math.round(Number(e.target.value))
        if (e.target.value !== '' && Number.isFinite(v) && v >= lo && v <= hi) onChange(v)
      }}
      onBlur={() => {
        const v = Math.min(hi, Math.max(lo, Number.isFinite(n) && text !== '' ? n : value))
        setText(String(v))
        onChange(v)
      }}
      data-buy-count
    />
  )
  const hint = (
    <span className={`count-hint${out ? ' is-out' : ''}`} data-count-hint>
      min {lo}
    </span>
  )
  if (!label)
    return (
      <span className="count-inline">
        {input}
        {out && hint}
      </span>
    )
  return (
    <label className="count-field">
      <span className="count-label">
        {label} · {hint}
      </span>
      {input}
    </label>
  )
}

export async function buyPack(setError: (s: string | null) => void, credits: number = CREDIT_PURCHASE.defaultCredits) {
  const r = await startCheckout(credits)
  // Accounts: buying needs a signed-in account (server answers 401 sign_in_required on the public site).
  if (!r.ok && r.error.message === 'sign_in_required') return window.location.assign(signInHref())
  if (r.ok) window.location.assign(r.data.checkoutUrl)
  else setError(`CREEM checkout did not open: ${r.error.message}`)
}

/** The field and its button. `size="large"` is the /cases/new layout; the bar uses the compact one. */
export function NewCheckForm({
  balance,
  onStarted,
  initial = '',
  size = 'compact',
  autoRun = false,
}: {
  balance: number | null
  onStarted?: () => void
  initial?: string
  size?: 'compact' | 'large'
  autoRun?: boolean
}) {
  const navigate = useNavigate()
  // ?domain=<text> prefills the box (never runs it): the forest's "Check again now" and the /wow search link here
  const [url, setUrl] = useState(() => initial || (new URLSearchParams(window.location.search).get('domain') ?? '').slice(0, 253))
  const [busy, setBusy] = useState(false)
  const autoStarted = useRef(false) // one run per mount, also under StrictMode's double effects
  const [error, setError] = useState<string | null>(null)
  const empty = balance !== null && balance < CREDITS_PER_VERIFICATION

  const run = async (target: string) => {
    if (busy) return
    if (!target.trim()) return setError('Type a company website first, e.g. holvi.com.')
    setBusy(true)
    setError(null)
    const r = await startVerify(target.trim())
    if (r.ok) {
      onStarted?.()
      navigate(`/cases/${encodeURIComponent(r.data.id)}`, { state: { live: true, url: target.trim() } })
    } else if (r.error.message === 'sign_in_required') {
      navigate(signInHref(`/?domain=${encodeURIComponent(target.trim())}`)) // a check runs on your own account; back to the box, prefilled
    } else if (r.error.kind === 'insufficient_credits') {
      setError('No checks left on this account.')
    } else if (r.error.kind === 'rate_limited') {
      setError(rateLimitedLine(r.error.retryAfterS))
    } else {
      setError(r.error.kind === 'bad_request' ? 'That is not a website address.' : `The check did not start: ${r.error.message}`)
    }
    setBusy(false)
  }

  useEffect(() => {
    if (!autoRun || !initial || empty || balance === null || autoStarted.current) return
    autoStarted.current = true
    void run(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, balance === null])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (empty) void buyPack(setError)
    else void run(url)
  }

  return (
    <form className={`newcheck is-${size}`} onSubmit={submit} data-newcheck>
      <label className={size === 'large' ? 'newcheck-label' : 'sr-only'} htmlFor={`newcheck-${size}`}>
        New check
      </label>
      <div className="newcheck-row">
        <input
          id={`newcheck-${size}`}
          className="newcheck-input"
          name="url"
          type="text"
          inputMode="url"
          maxLength={253}
          autoComplete="off"
          spellCheck={false}
          placeholder="company website"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
        />
        {empty ? (
          <>
            <button type="submit" className="newcheck-btn is-buy" data-buy>
              Buy {fmtCount(CREDIT_PURCHASE.defaultCredits, 'check')} · {fmtEur(CREDIT_PURCHASE.defaultCredits * PER_CHECK)} + VAT
            </button>
            {/* Every visitor starts at 0 credits: the pack, and for a whole book of merchants the Sweep, one quiet link. */}
            <Link className="newcheck-sweep" to="/sweep" data-sweep>
              Checking a whole portfolio? {PORTFOLIO_SWEEP.name} · {fmtEur(PORTFOLIO_SWEEP.priceEur)}
            </Link>
          </>
        ) : (
          <button type="submit" className="newcheck-btn" disabled={busy} data-run>
            {busy ? 'Starting…' : `Run check (${fmtCount(CREDITS_PER_VERIFICATION, 'credit')})`}
          </button>
        )}
      </div>
      {error && (
        <p className="newcheck-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
