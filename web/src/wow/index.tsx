// /wow: each company is a tree; its rings are the captures of its website, scarred rings are the flags.
// Reads frozen cases from GET /api/cases and falls back to the hand-written fixture, so it always cold-opens.
import { Component, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Verification } from '../../../shared/contract'
import { fixtureCases } from './fixture'
import { toTreeModel } from './rings'
import { Specimen, specimenLayout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useReducedMotion } from './useReducedMotion'
import { useWow } from './store'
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

/** The case with the most flags is the story; a ?case=<id> picks one explicitly. */
function pickStory(cases: Verification[]): Verification {
  const id = new URLSearchParams(location.search).get('case')
  return cases.find((c) => c.id === id) ?? [...cases].sort((a, b) => b.flags.length - a.flags.length)[0]
}

function Loading({ ready }: { ready: boolean }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 320)
    return () => clearTimeout(t)
  }, [ready])
  if (gone) return null
  return (
    <div className={`wow-loading${ready ? ' is-done' : ''}`} data-wow-loading>
      <div className="wow-loading-rings" aria-hidden />
      <p>Reading the web history</p>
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
  const ready = useWow((s) => s.ready)
  const reducedMotion = useReducedMotion()
  const quality = useMemo(pickQuality, [])
  const story = useMemo(() => (cases ? pickStory(cases) : null), [cases])
  const model = useMemo(() => (story ? toTreeModel(story) : null), [story])
  const layout = useMemo(() => (model ? specimenLayout(model) : null), [model])

  return (
    <div className="wow-root">
      <SceneBoundary>
        {model && layout && (
          <Stage focus={layout.focus} distance={Math.max(6, layout.height * 1.7)} quality={quality} reducedMotion={reducedMotion}>
            <Specimen model={model} reducedMotion={reducedMotion} />
          </Stage>
        )}
      </SceneBoundary>

      <a className="wow-back" href="/" data-wow-back>
        Back to the case list
      </a>

      <div className="wow-hint" data-wow-hint>
        <span>Drag to turn</span>
        <span>Click a glowing ring</span>
      </div>

      <Loading ready={ready && !!model} />
    </div>
  )
}
