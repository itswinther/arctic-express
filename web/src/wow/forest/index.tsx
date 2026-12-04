// /forest: every checked company is a tree; watched merchants grow a new scar live when monitoring raises an alert.
// Values, never verdicts. Lead-owned glue: WORLD (./world) draws the 3D, INTERACTION (./ui) the data and HUD.
import '@fontsource/inter-tight/800.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/jetbrains-mono/400.css'
import { Component, useCallback, useMemo, type ReactNode } from 'react'
import type * as THREE from 'three'
import { pickQuality } from '../Stage'
import { useReducedMotion } from '../useReducedMotion'
import { usePageTitle } from '../usePageTitle'
import ForestWorld from './world/ForestWorld'
import ForestHud from './ui/ForestHud'
import { useForestData } from './ui/data'

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function ForestScreen() {
  const data = useForestData()
  usePageTitle('Monitoring · Tervas')
  const quality = useMemo(pickQuality, [])
  const reducedMotion = useReducedMotion()
  const onReady = useCallback((ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => {
    if (new URLSearchParams(location.search).has('gate')) window.__wow = ctx
  }, [])
  return (
    <div className="forest-root" style={{ position: 'fixed', inset: 0, background: '#0B0D10', overflow: 'hidden' }}>
      <SceneBoundary>
        <ForestWorld trees={data.forest.trees} quality={quality} reducedMotion={reducedMotion} onReady={onReady} />
      </SceneBoundary>
      <ForestHud data={data} quality={quality} reducedMotion={reducedMotion} />
    </div>
  )
}
