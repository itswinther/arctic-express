// The product's name (Tervas, chosen 14:05 by the team; domain tervas.app). Renaming the product is this one line.
export const BRAND = 'Tervas'

/** Page title per screen: "<screen> · Tervas". */
export function pageTitle(screen?: string): string {
  return screen ? `${screen} · ${BRAND}` : `${BRAND} · company web-history checks`
}
