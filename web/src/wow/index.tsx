// /wow: each company is a tree; its rings are the captures of its website, scarred rings are the findings.
// Reads frozen cases from GET /api/cases and falls back to the hand-written fixture, so it always cold-opens.
import '@fontsource/inter-tight/800.css'
import '@fontsource/inter-tight/900.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import { Component, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Verification } from '../../../shared/contract'
import { fixtureCases } from './fixture'
import { toTreeModel } from './rings'
import { Specimen, specimenLayout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useReducedMotion } from './useReducedMotion'
import { useWow } from './store'
import { Chapter, Crosshair, EvidenceCard, Headline, Rail, Readout, useWowInput } from './Hud'
import './wow.css'

export { CoreSample } from './CoreSample'

function useCases(): Verification[] | null {
  const [cases, setCases] = useState<Verification[] | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/cases')
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((list: Verification[]) => alive && setCases(Array.isArray(list) && list.length ? list : fixtureCases))
    return () => void (alive = false)
  }, [])
  return cases
}

/** The story is the case with the longest history and the most findings; ?case=<id or domain> picks one. */
function pickStory(cases: Verification[]): Verification {
  const id = new URLSearchParams(location.search).get('case')
  const score = (c: Verification) => c.layers.length + c.flags.filter((f) => f.severity !== 'low').length
  return cases.find((c) => c.id === id || c.domain === id) ?? [...cases].sort((a, b) => score(b) - score(a))[0]
}

function Loading({ ready }: { ready: boolean }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 200)
    return () => clearTimeout(t)
  }, [ready])
  if (gone) return null
  return (
    <div className={`wow-loading${ready ? ' is-done' : ''}`} data-wow-loading>
      <div className="wow-loading-rings" aria-hidden />
      <p className="wow-mono">Reading the web history</p>
    </div>
  )
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="wow-still">
        <div className="wow-loading-rings is-still" aria-hidden />
        <p>The 3D view could not start on this device. The case itself is unchanged.</p>
      </div>
    )
  }
}

export default function Wow() {
  const cases = useCases()
  const ready = useWow((s) => !!s.readyAt)
  const reducedMotion = useReducedMotion()
  const quality = useMemo(pickQuality, [])
  const story = useMemo(() => (cases ? pickStory(cases) : null), [cases])
  const model = useMemo(() => (story ? toTreeModel(story) : null), [story])
  const layout = useMemo(() => (model ? specimenLayout(model) : null), [model])
  useWowInput(model)

  return (
    <div className="wow-root">
      <SceneBoundary>
        {model && layout && (
          <Stage views={layout} quality={quality} reducedMotion={reducedMotion}>
            <Specimen model={model} reducedMotion={reducedMotion} />
          </Stage>
        )}
      </SceneBoundary>
      <div className="wow-grid" aria-hidden />

      <nav className="wow-nav">
        <a href="/" data-wow-back>
          Back
        </a>
        <a href="/proof">See the proof</a>
      </nav>

      {model && (
        <>
          <Chapter model={model} />
          <Headline model={model} />
          <Readout model={model} />
          <Rail model={model} />
          <EvidenceCard model={model} />
        </>
      )}

      <div className="wow-hint" data-wow-hint>
        <span>Scroll to cut</span>
        <span>Drag to turn</span>
        <span>Click a scar</span>
      </div>

      <Crosshair />
      <Loading ready={ready && !!model} />
    </div>
  )
}
