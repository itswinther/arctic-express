// Credits line + "New check" field (brief section 5): "19 CREEM credits · €1.50 per check · Buy 20 for €30", "Run check (1 credit)",
// and when the balance is empty the button becomes "Buy 20 checks · €30" (CREEM checkout).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION } from '../../../shared/contract'
import { getCredits, startCheckout, startVerify } from '../lib/api'
import { fmtCount, fmtEur } from '../lib/format'

const PER_CHECK = CREDIT_PACK.priceEur / CREDIT_PACK.credits

export function useCredits(refreshKey: unknown) {
  const [balance, setBalance] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    getCredits().then((r) => alive && r.ok && setBalance(r.data.balance))
    return () => void (alive = false)
  }, [refreshKey])
  return [balance, setBalance] as const
}

/** "20 CREEM credits · €1.50 per check" and the CREEM checkout one click away: "Buy 20 for €30" (finding #1). */
export function CreditsLine({ balance }: { balance: number | null }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (balance === null) return null
  const buy = async () => {
    setBusy(true)
    await buyPack(setError)
    setBusy(false)
  }
  return (
    <span className="credits num" data-credits>
      <span>
        {fmtCount(Math.max(0, balance), 'CREEM credit')} · {fmtEur(PER_CHECK)} per check
      </span>
      <button type="button" className="credits-buy" onClick={() => void buy()} disabled={busy} aria-busy={busy} data-buy-pack>
        {busy ? 'Opening CREEM…' : `Buy ${fmtCount(CREDIT_PACK.credits)} for ${fmtEur(CREDIT_PACK.priceEur)}`}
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

export async function buyPack(setError: (s: string | null) => void) {
  const r = await startCheckout()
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
  const [url, setUrl] = useState(initial)
  const [busy, setBusy] = useState(false)
  const autoStarted = useRef(false) // one run per mount, also under StrictMode's double effects
  const [error, setError] = useState<string | null>(null)
  const empty = balance !== null && balance < CREDITS_PER_VERIFICATION

  const run = async (target: string) => {
    if (!target.trim() || busy) return
    setBusy(true)
    setError(null)
    const r = await startVerify(target.trim())
    if (r.ok) {
      onStarted?.()
      navigate(`/cases/${encodeURIComponent(r.data.id)}`, { state: { live: true, url: target.trim() } })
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
          <button type="submit" className="newcheck-btn is-buy" data-buy>
            Buy {fmtCount(CREDIT_PACK.credits, 'check')} · {fmtEur(CREDIT_PACK.priceEur)}
          </button>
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
