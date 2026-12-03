// The product's working name. A placeholder (brief section 6): renaming the product is this one line.
export const BRAND = 'STRATA'

/** Page title per screen: "<screen> · STRATA". */
export function pageTitle(screen?: string): string {
  return screen ? `${screen} · ${BRAND}` : `${BRAND} · company web-history checks`
}
