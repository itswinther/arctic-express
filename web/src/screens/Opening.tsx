// Opening `/`: one real company caught by its own history, as one sentence derived from the opening case (brief section 4, row 1).
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Verification } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { getCases } from '../lib/api'
import { openingStory } from '../lib/derive'
import { SiteFooter } from './SiteFooter'
import { TopBar } from './TopBar'
import { NewCheckForm, useCredits } from './NewCheck'
import { usePresenter } from '../app/presenter'
import '../styles/opening.css'

export default function Opening() {
  const [cases, setCases] = useState<Verification[] | null>(null)
  const [balance] = useCredits('opening')
  const presenter = usePresenter()
  // Owner 2026-12-04: the home page says what Tervas does first; the example waits behind an "Example" tab in the same spot.
  const [showExample, setShowExample] = useState(false)
  useEffect(() => {
    // Start loading the wow screen's code now, so the click into it does not wait for the download (wow fix 6).
    const t = setTimeout(() => void import('../wow/index.tsx'), 800)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    document.title = pageTitle()
    getCases().then((r) => setCases(r.ok ? r.data : []))
  }, [])
  const story = useMemo(() => (cases ? openingStory(cases) : null), [cases])

  // Long sentences set a step smaller so they stay four lines or fewer at display size.
  const len = story?.sentence.length ?? 0
  const size = len > 120 ? 'is-longer' : len > 78 ? 'is-long' : 'is-short'

  return (
    <main className="opening">
      {/* The bar's right side is Pricing · Terms · Privacy and the account (no ⓘ on the home page, mik 2026-12-04). */}
      <TopBar />

      {/* Presenter mode (/?present) keeps the pitch's opening: the story sentence at display size. */}
      {story && presenter.active && (
        <div className="opening-story">
          <h1 className={`opening-sentence arrive ${size}`} data-opening-sentence>
            {story.sentence}
          </h1>
          <p className="opening-support arrive num" style={{ '--delay': '0.3s' } as React.CSSProperties}>
            {story.supportLine}
          </p>
          <div className="arrive" style={{ '--delay': '0.5s' } as React.CSSProperties}>
            <Link className="cta" to={`/wow?case=${encodeURIComponent(story.caseId)}`} data-next>
              See its history <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>
        </div>
      )}
      {/* The normal home page: what Tervas does, the search box, and the story as one example. */}
      {!presenter.active && (
        <div className="home">
          <h1 className="home-h arrive">Check any business by its web history</h1>
          <p className="home-sub arrive" style={{ '--delay': '0.15s' } as React.CSSProperties}>
            Before you onboard a business, see what it used to be. An agent reads every archived capture of its website: what
            changed, when, and the source for each finding. €1.50 a check, your first one free.
          </p>
          <div className="home-check arrive" style={{ '--delay': '0.3s' } as React.CSSProperties}>
            <NewCheckForm balance={balance} size="large" />
            <Link className="home-proof" to="/proof" data-proof-link>
              How well it works <span aria-hidden>→</span>
            </Link>
          </div>
          {story && (
            <div className="home-example arrive" style={{ '--delay': '0.45s' } as React.CSSProperties}>
              <button
                type="button"
                className={`home-tab${showExample ? ' is-open' : ''}`}
                aria-expanded={showExample}
                aria-controls="home-example-body"
                onClick={() => setShowExample((x) => !x)}
                data-example-tab
              >
                Example
                <svg className="home-tab-chev" viewBox="0 0 20 20" aria-hidden>
                  <path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {showExample && (
                <div id="home-example-body" className="home-example-body">
                  <p className="home-example-text" data-opening-sentence>
                    {story.sentence}
                  </p>
                  <p className="home-example-meta num">{story.supportLine}</p>
                  <Link className="home-example-link" to={`/wow?case=${encodeURIComponent(story.caseId)}`} data-next>
                    See its history <span aria-hidden>→</span>
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {cases && !story && presenter.active && (
        // PARALLAX-QUESTION: no regulator-warned case with a business_change or young_site flag exists; brief names no fallback.
        <div className="opening-story">
          <p className="opening-support">No frozen case to open with yet.</p>
        </div>
      )}
      <SiteFooter />
    </main>
  )
}
