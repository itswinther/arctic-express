// Palette from docs/parallax/brief.md section 6: near-black and white, one warm accent only on scars.
export const C = {
  ground: '#0B0D10',
  text: '#ECE8E1',
  muted: '#8A8F98',
  accent: '#FF5A36',
  review: '#E8B341',
} as const

/** Scroll budget: the first CUT_PX of scroll slice the disc out of the trunk, then each RING_PX is one ring. */
export const CUT_PX = 900
export const RING_PX = 120

/** Review switch (pass 7, not approved yet): a faint background cue on a tree whose check finished with no findings
 *  above low. OFF by default; on only with ?cue=1 or by flipping this constant. */
export const CUE_DEFAULT = false
