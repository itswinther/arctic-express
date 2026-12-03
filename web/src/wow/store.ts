// Scene state shared between the 3D scene and the DOM overlays, without re-rendering the canvas.
import { create } from 'zustand'

export type RingRef = { modelId: string; ring: number }

type WowState = {
  hover: RingRef | null
  selected: RingRef | null
  /** Ring the scroll wheel has travelled to, per tree (time scrub). */
  scrub: Record<string, number>
  ready: boolean
  setHover: (r: RingRef | null) => void
  select: (r: RingRef | null) => void
  setScrub: (modelId: string, ring: number) => void
  setReady: () => void
}

export const useWow = create<WowState>((set) => ({
  hover: null,
  selected: null,
  scrub: {},
  ready: false,
  setHover: (hover) => set({ hover }),
  select: (selected) => set({ selected }),
  setScrub: (modelId, ring) => set((s) => ({ scrub: { ...s.scrub, [modelId]: ring } })),
  setReady: () => set({ ready: true }),
}))
