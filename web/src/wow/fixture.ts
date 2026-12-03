// Hand-written fixture for the Wow lane, following `Verification` from shared/contract.ts exactly.
// Real frozen runs replace it as soon as data/cases/*.json exist (GET /api/cases).
// Every company and domain here is fictional (.example is a reserved TLD), so no real business is shown with invented flags.
import type { Flag, Layer, SiteFacts, Verification } from '../../../shared/contract'

type Capture = { at: string; facts: SiteFacts; title?: string; flags?: string[] }

function build(base: Omit<Verification, 'layers' | 'flags' | 'firstSeenAt'>, captures: Capture[], flags: Flag[]): Verification {
  const layers: Layer[] = captures.map((c, i) => ({
    id: `${base.id}:L${i}`,
    capturedAt: c.at,
    url: `https://${base.domain}/`,
    title: c.title ?? c.facts.companyName,
    facts: c.facts,
    flagIds: c.flags ?? [],
  }))
  return { ...base, firstSeenAt: layers[0]?.capturedAt, layers, flags }
}

const economics = (calls: number, tm: number) => ({
  keenableCalls: calls,
  timeMachineCalls: tm,
  verdaPromptTokens: 18400,
  verdaCompletionTokens: 950,
  costEur: 0.19,
  priceEur: 1.5,
})

// ---------- 1. A long, calm history: one joinery workshop since 2015 ----------
const CLEAN_ID = 'v_nordvik-joinery.example_202612031040'
const joinery: SiteFacts = {
  companyName: 'Nordvik Joinery Oy',
  businessDescription: 'Custom kitchens, stairs and furniture made in our Tampere workshop.',
  businessCategory: 'joinery and furniture making',
  address: 'Hatanpään valtatie 34, 33100 Tampere',
  country: 'FI',
  teamMembers: ['Aino Nordvik', 'Mikko Saari', 'Laura Heino'],
  contactEmail: 'info@nordvik-joinery.example',
}
const cleanDates = [
  '2015-04-12', '2015-11-02', '2016-06-19', '2017-01-08', '2017-09-23', '2018-05-14', '2018-12-01', '2019-07-07',
  '2020-02-16', '2020-10-30', '2021-06-11', '2022-01-20', '2022-08-29', '2023-03-15', '2023-11-04', '2024-05-22',
  '2024-12-09', '2025-06-30', '2026-01-18', '2026-07-05', '2026-11-21',
]
export const cleanCase: Verification = build(
  {
    id: CLEAN_ID,
    domain: 'nordvik-joinery.example',
    requestedAt: '2026-12-03T10:40:00Z',
    completedAt: '2026-12-03T10:40:48Z',
    status: 'done',
    historySource: 'time-machine',
    companyName: 'Nordvik Joinery Oy',
    riskBand: 'no_findings',
    memo: 'Eleven years of captures show the same business, address and team. No adverse media found. Nothing here needs a closer look.',
    model: 'deepseek-4-1-flash-1017',
    economics: economics(14, 23),
    creditsCharged: 1,
    label: 'legitimate',
  },
  cleanDates.map((d, i) => ({
    at: `${d}T09:00:00Z`,
    facts: i < 6 ? { ...joinery, teamMembers: ['Aino Nordvik', 'Mikko Saari'] } : joinery,
  })),
  [],
)

// ---------- 2. A furniture shop whose site turned into a crypto exchange ----------
const SHELL_ID = 'v_lindgren-furniture.example_202612031052'
const furniture: SiteFacts = {
  companyName: 'Lindgren Furniture Ab',
  businessDescription: 'Family-run furniture shop selling solid oak tables and chairs since 1998.',
  businessCategory: 'furniture retail',
  address: 'Mannerheimintie 88, 00250 Helsinki',
  country: 'FI',
  teamMembers: ['Erik Lindgren', 'Sofia Lindgren', 'Jari Koskinen'],
  contactEmail: 'shop@lindgren-furniture.example',
}
const crypto: SiteFacts = {
  companyName: 'LindX Exchange',
  businessDescription: 'Trade 300+ crypto assets with up to 100x leverage and guaranteed daily returns.',
  businessCategory: 'crypto exchange',
  address: 'Suite 4, 12 Archbishop Makarios Avenue, Larnaca',
  country: 'CY',
  teamMembers: ['Erik Lindgren', 'Sofia Lindgren', 'Jari Koskinen'],
  contactEmail: 'support@lindx.example',
}
const F = (n: number) => `${SHELL_ID}:F${n}`
const shellFlags: Flag[] = [
  {
    id: F(0),
    kind: 'business_change',
    severity: 'high',
    at: '2024-02-11',
    title: 'Business line changed',
    detail: 'From furniture retail to a leveraged crypto exchange, on the same domain.',
    before: 'Family-run furniture shop selling solid oak tables and chairs since 1998.',
    after: 'Trade 300+ crypto assets with up to 100x leverage and guaranteed daily returns.',
    sources: [
      { url: 'https://lindgren-furniture.example/', capturedAt: '2023-12-02T09:00:00Z', quote: 'solid oak tables and chairs since 1998' },
      { url: 'https://lindgren-furniture.example/', capturedAt: '2024-02-11T09:00:00Z', quote: 'up to 100x leverage and guaranteed daily returns' },
    ],
  },
  {
    id: F(1),
    kind: 'name_change',
    severity: 'medium',
    at: '2024-02-11',
    title: 'Company name changed',
    detail: 'The site now trades as LindX Exchange instead of Lindgren Furniture Ab.',
    before: 'Lindgren Furniture Ab',
    after: 'LindX Exchange',
    sources: [{ url: 'https://lindgren-furniture.example/', capturedAt: '2024-02-11T09:00:00Z', quote: 'Welcome to LindX Exchange' }],
  },
  {
    id: F(2),
    kind: 'address_change',
    severity: 'medium',
    at: '2024-05-19',
    title: 'Address moved abroad',
    detail: 'From a Helsinki shop front to a serviced office suite in Larnaca, Cyprus.',
    before: 'Mannerheimintie 88, 00250 Helsinki',
    after: 'Suite 4, 12 Archbishop Makarios Avenue, Larnaca',
    sources: [{ url: 'https://lindgren-furniture.example/contact', capturedAt: '2024-05-19T09:00:00Z', quote: 'Suite 4, 12 Archbishop Makarios Avenue' }],
  },
  {
    id: F(3),
    kind: 'team_removed',
    severity: 'medium',
    at: '2024-08-25',
    title: 'Team page removed',
    detail: 'The three named people disappeared; no person is named anywhere on the site.',
    before: 'Erik Lindgren, Sofia Lindgren, Jari Koskinen',
    after: 'No named people',
    sources: [{ url: 'https://lindgren-furniture.example/about', capturedAt: '2024-08-25T09:00:00Z' }],
  },
  {
    id: F(4),
    kind: 'adverse_media',
    severity: 'high',
    at: '2025-03-04',
    title: 'Regulator warning',
    detail: 'A financial regulator warns that LindX Exchange offers investments without authorisation.',
    after: 'Listed on a regulator warning page',
    sources: [
      {
        url: 'https://regulator-warnings.example/lindx-exchange',
        publishedAt: '2025-03-04T00:00:00Z',
        quote: 'LindX Exchange is not authorised to offer these services.',
      },
    ],
  },
]
const shellCaptures: Capture[] = [
  ...[
    '2016-03-20', '2016-11-05', '2017-07-15', '2018-02-24', '2018-10-13', '2019-05-26', '2020-01-11', '2020-09-06',
    '2021-04-17', '2021-12-04', '2022-07-23', '2023-03-11', '2023-12-02',
  ].map((d) => ({ at: `${d}T09:00:00Z`, facts: furniture })),
  { at: '2024-02-11T09:00:00Z', facts: crypto, flags: [F(0), F(1)] },
  { at: '2024-05-19T09:00:00Z', facts: { ...crypto }, flags: [F(2)] },
  { at: '2024-08-25T09:00:00Z', facts: { ...crypto, teamMembers: [] }, flags: [F(3)] },
  { at: '2025-03-04T09:00:00Z', facts: { ...crypto, teamMembers: [] }, flags: [F(4)] },
  { at: '2025-10-18T09:00:00Z', facts: { ...crypto, teamMembers: [] } },
  { at: '2026-11-08T09:00:00Z', facts: { ...crypto, teamMembers: [] } },
]
export const shellCase: Verification = build(
  {
    id: SHELL_ID,
    domain: 'lindgren-furniture.example',
    requestedAt: '2026-12-03T10:52:00Z',
    completedAt: '2026-12-03T10:52:51Z',
    status: 'done',
    historySource: 'time-machine',
    companyName: 'LindX Exchange',
    riskBand: 'escalate',
    memo: 'The domain sold furniture for eight years, then became a leveraged crypto exchange in February 2024 [F0], renamed itself [F1], moved to a Cyprus office suite [F2] and removed its named team [F3]. A regulator warning followed [F4]. An analyst should review before onboarding.',
    model: 'deepseek-4-1-flash-1017',
    economics: economics(16, 21),
    creditsCharged: 1,
    label: 'regulator_warning',
  },
  shellCaptures,
  shellFlags,
)

// ---------- 3. A site with almost no history: the sapling ----------
const YOUNG_ID = 'v_quantyield-capital.example_202612031101'
const Y = (n: number) => `${YOUNG_ID}:F${n}`
const quant: SiteFacts = {
  companyName: 'QuantYield Capital',
  businessDescription: 'AI-managed forex accounts with 4% guaranteed weekly profit.',
  businessCategory: 'investment platform',
  country: 'unknown',
  teamMembers: [],
}
export const youngCase: Verification = build(
  {
    id: YOUNG_ID,
    domain: 'quantyield-capital.example',
    requestedAt: '2026-12-03T11:01:00Z',
    completedAt: '2026-12-03T11:01:22Z',
    status: 'done',
    historySource: 'time-machine',
    companyName: 'QuantYield Capital',
    riskBand: 'escalate',
    memo: 'The site was first captured seven weeks ago [F0] and already appears on a regulator warning page [F1]. There is no earlier web history to check claims against.',
    model: 'deepseek-4-1-flash-1017',
    economics: economics(9, 4),
    creditsCharged: 1,
    label: 'regulator_warning',
  },
  [
    { at: '2026-10-14T09:00:00Z', facts: quant, flags: [Y(0)] },
    { at: '2026-11-02T09:00:00Z', facts: quant, flags: [Y(1)] },
    { at: '2026-11-27T09:00:00Z', facts: quant },
  ],
  [
    {
      id: Y(0),
      kind: 'young_site',
      severity: 'high',
      at: '2026-10-14',
      title: 'Site is seven weeks old',
      detail: 'The first capture of this domain is from 14 October 2026.',
      sources: [{ url: 'https://quantyield-capital.example/', capturedAt: '2026-10-14T09:00:00Z' }],
    },
    {
      id: Y(1),
      kind: 'adverse_media',
      severity: 'high',
      at: '2026-11-02',
      title: 'Regulator warning',
      detail: 'Listed as an unauthorised firm two weeks after the site appeared.',
      sources: [{ url: 'https://regulator-warnings.example/quantyield-capital', publishedAt: '2026-11-02T00:00:00Z' }],
    },
  ],
)

export const fixtureCases: Verification[] = [cleanCase, shellCase, youngCase]
