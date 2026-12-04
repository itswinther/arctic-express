// The 3D half of /wow, split from the HUD so the page shows its designed still (headline and findings rail from the
// data) before three.js has even downloaded; index.tsx loads this module lazily behind that still.
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Verification } from '../../../shared/contract'
import { quietCheck, toTreeModel, type TreeModel } from './rings'
import { HOME_AZ, Specimen, specimenLayout, type Layout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useWow } from './store'

/** Two trees side by side: the reference company to the left of the story, as seen from the home camera. */
function compareLayout(story: Layout, other: Layout) {
  const right = new THREE.Vector3(Math.cos(HOME_AZ), 0, -Math.sin(HOME_AZ))
  const gap = 0.55 * (Math.max(story.shape.height, 1.4) + Math.max(other.shape.height, 1.4)) + 0.8
  const offset = right.clone().multiplyScalar(-gap)
  const H = Math.max(story.shape.height, other.shape.height, 1.4)
  const otherOutside = other.outside.clone().add(offset)
  return {
    offset: [offset.x, offset.y, offset.z] as [number, number, number],
    views: {
      overview: { focus: offset.clone().multiplyScalar(0.5).setY(H * 0.46), distance: Math.max(story.overview.distance, other.overview.distance) + gap * 1.5 },
      cut: {
        focus: new THREE.Vector3().lerpVectors(story.outside, otherOutside, 0.5),
        distance: Math.max(story.cut.distance, other.cut.distance) + otherOutside.distanceTo(story.outside) * 1.05,
      },
    },
  }
}

export default function Scene({
  model,
  story,
  reference,
  reducedMotion,
  tagOf,
  cue = false,
}: {
  model: TreeModel
  story: Verification
  reference: Verification | null
  reducedMotion: boolean
  tagOf: (m: TreeModel, v: Verification) => string
  /** Review switch: show the quiet-tree cue on trees whose check qualifies (quietCheck). */
  cue?: boolean
}) {
  const compare = useWow((s) => s.compare)
  const quality = useMemo(pickQuality, [])
  const layout = useMemo(() => specimenLayout(model), [model])
  const refModel = useMemo(() => (reference ? toTreeModel(reference) : null), [reference])
  const pair = useMemo(() => (refModel ? compareLayout(layout, specimenLayout(refModel)) : null), [layout, refModel])
  const views = useMemo(() => ({ ...layout, compare: pair?.views }), [layout, pair])
  return (
    <Stage views={views} quality={quality} reducedMotion={reducedMotion}>
      <Specimen model={model} reducedMotion={reducedMotion} tag={compare ? tagOf(model, story) : undefined} cue={cue && quietCheck(story)} />
      {compare && refModel && reference && pair && (
        <Specimen key={refModel.id} model={refModel} position={pair.offset} primary={false} reducedMotion={reducedMotion} tag={tagOf(refModel, reference)} cue={cue && quietCheck(reference)} />
      )}
    </Stage>
  )
}
