// Forest scene state shared by WORLD (3D) and INTERACTION (DOM), without re-rendering the canvas.
// Lead-owned: both lanes read and call these actions; ask the lead to add a field.
import { create } from 'zustand'
import type { LiveScar, TreePlacement } from './types'

export type Hover = { domain: string; x: number; y: number } | null

type ForestState = {
  /** Set by WORLD on pointer over a tree (x/y are viewport px for the DOM tooltip). */
  hover: Hover
  /** Set by WORLD on click or by INTERACTION (rail, keyboard); WORLD flies the camera there. */
  selected: string | null
  /** Set by WORLD when the fly-in to `selected` has finished; INTERACTION then opens the tree view. */
  arrived: string | null
  /** Set by WORLD once the trees stand (after its grow-in); INTERACTION hides the loading state. */
  readyAt: number | null
  /** Keyboard / list cursor (arrow keys, sidebar hover): WORLD highlights that tree and keeps it in view, no fly-in. */
  focus: string | null
  /** Set (by either lane) to enter that tree's rings: INTERACTION navigates to /wow?case=<id>&play=full&from=forest. */
  openRequest: string | null
  /** Set by INTERACTION when the hand-over to the tree view starts (second Enter / Open rings / double-click):
   *  WORLD dissolves every other tree and eases the camera to the hand-over pose; INTERACTION fades out and navigates. */
  leaving: { domain: string; at: number } | null
  placements: Record<string, TreePlacement>
  /** Pushed by INTERACTION as alerts arrive; WORLD grows each one on its tree. */
  liveScars: LiveScar[]
  setHover: (h: Hover) => void
  select: (domain: string | null) => void
  arrive: (domain: string | null) => void
  setReady: () => void
  setFocus: (domain: string | null) => void
  requestOpen: (domain: string | null) => void
  setLeaving: (domain: string | null) => void
  setPlacements: (p: Record<string, TreePlacement>) => void
  addLiveScar: (s: LiveScar) => void
}

export const useForest = create<ForestState>((set) => ({
  hover: null,
  selected: null,
  arrived: null,
  readyAt: null,
  focus: null,
  openRequest: null,
  leaving: null,
  placements: {},
  liveScars: [],
  setHover: (hover) => set({ hover }),
  select: (selected) => set({ selected, arrived: null }),
  arrive: (arrived) => set({ arrived }),
  setReady: () => set((s) => (s.readyAt ? s : { readyAt: performance.now() })),
  setFocus: (focus) => set({ focus }),
  requestOpen: (openRequest) => set({ openRequest }),
  setLeaving: (d) => set({ leaving: d ? { domain: d, at: performance.now() } : null }),
  setPlacements: (placements) => set({ placements }),
  addLiveScar: (s) => set((st) => (st.liveScars.some((x) => x.alertId === s.alertId) ? st : { liveScars: [...st.liveScars, s] })),
}))
