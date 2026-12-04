// Forest + watchlist fixture (dev only, until GET /api/forest and /api/watchlist answer).
// Generated from evidence/eval-202612031100.json (domains, captures, first-seen dates, flags) and data/cases/*.json.
// Ring dates and scars of the evaluated firms come from their full runs in evidence/runs/<verificationId>.json (copied to web/public/wow/runs/).
// The two watched merchants and their alerts are hand-written (demo merchant + holvi.com).
import type { Forest, WatchAlert } from '../../../../shared/contract'

export const forestFixture: Forest = {
 "generatedAt": "2026-12-04T09:50:00Z",
 "trees": [
  {
   "domain": "strata-demo-merchant.pwfwnrw5ws.workers.dev",
   "verificationId": "v_strata-demo-merchant.pwfwnrw5ws.workers.dev_fixture",
   "companyName": "Kuusela Oak Works (demo merchant)",
   "group": "watching",
   "firstSeenAt": "2026-12-03T10:40:00Z",
   "lastCapturedAt": "2026-12-04T09:30:00Z",
   "rings": [
    {
     "at": "2026-12-03T10:40:00Z",
     "severity": null
    },
    {
     "at": "2026-12-03T14:09:00Z",
     "severity": null
    },
    {
     "at": "2026-12-04T09:30:00Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "business_change",
     "severity": "high",
     "at": "2026-12-04T09:30:00Z",
     "title": "Business line changed"
    }
   ],
   "monitor": {
    "since": "2026-12-03T14:09:00Z",
    "lastCheckAt": "2026-12-04T09:30:00Z",
    "openAlerts": 1
   },
   "sharedIds": []
  },
  {
   "domain": "holvi.com",
   "verificationId": "v_holvi.com_202612030936",
   "companyName": "Holvi",
   "group": "watching",
   "firstSeenAt": "2019-06-16T08:52:10Z",
   "lastCapturedAt": "2026-11-30T13:24:41Z",
   "rings": [
    {
     "at": "2019-06-16T08:52:10Z",
     "severity": null
    },
    {
     "at": "2019-12-07T05:59:09Z",
     "severity": null
    },
    {
     "at": "2021-03-08T12:41:46Z",
     "severity": null
    },
    {
     "at": "2022-05-28T04:13:21Z",
     "severity": null
    },
    {
     "at": "2022-12-06T23:26:50Z",
     "severity": null
    },
    {
     "at": "2024-02-28T23:29:50Z",
     "severity": null
    },
    {
     "at": "2025-06-19T12:21:10Z",
     "severity": null
    },
    {
     "at": "2026-02-28T16:58:30Z",
     "severity": null
    },
    {
     "at": "2026-05-29T19:25:31Z",
     "severity": null
    },
    {
     "at": "2026-07-31T14:54:32Z",
     "severity": null
    },
    {
     "at": "2026-09-30T03:02:42Z",
     "severity": null
    },
    {
     "at": "2026-11-30T13:24:41Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2022-12-21T15:10:27Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-13T22:16:22Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-10T16:04:15Z",
     "title": "Adverse media mention"
    }
   ],
   "monitor": {
    "since": "2026-12-03T14:12:00Z",
    "lastCheckAt": "2026-12-04T09:00:00Z",
    "openAlerts": 0
   },
   "sharedIds": []
  },
  {
   "domain": "shumbazs.com",
   "verificationId": "v_shumbazs.com_202612031019",
   "group": "case",
   "rings": [
    {
     "at": "2018-06-22T03:13:29Z",
     "severity": null
    },
    {
     "at": "2024-11-03T21:24:31Z",
     "severity": "high"
    },
    {
     "at": "2026-06-19T07:59:18Z",
     "severity": "high"
    },
    {
     "at": "2026-07-28T16:29:15Z",
     "severity": null
    },
    {
     "at": "2026-09-25T19:18:16Z",
     "severity": null
    },
    {
     "at": "2026-10-28T18:08:16Z",
     "severity": "medium"
    },
    {
     "at": "2026-11-23T20:46:16Z",
     "severity": "high"
    },
    {
     "at": "2026-12-01T15:34:16Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "business_change",
     "severity": "high",
     "at": "2024-11-03T21:24:31Z",
     "title": "Business line changed"
    },
    {
     "kind": "business_change",
     "severity": "high",
     "at": "2026-06-19T07:59:18Z",
     "title": "Business line changed"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "companyName": "Shumba Capital Ltd",
   "firstSeenAt": "2018-06-22T03:13:29Z",
   "lastCapturedAt": "2026-12-01T15:34:16Z"
  },
  {
   "domain": "interactivecrypto.com",
   "verificationId": "v_interactivecrypto.com_202612030937",
   "group": "case",
   "rings": [
    {
     "at": "2018-01-24T03:26:38Z",
     "severity": null
    },
    {
     "at": "2018-05-23T01:07:36Z",
     "severity": null
    },
    {
     "at": "2018-10-18T10:38:33Z",
     "severity": null
    },
    {
     "at": "2019-02-22T07:29:52Z",
     "severity": null
    },
    {
     "at": "2021-03-04T00:07:16Z",
     "severity": "high"
    },
    {
     "at": "2021-10-28T15:12:30Z",
     "severity": null
    },
    {
     "at": "2022-10-04T20:34:25Z",
     "severity": null
    },
    {
     "at": "2023-12-11T18:09:32Z",
     "severity": null
    },
    {
     "at": "2024-07-13T22:13:56Z",
     "severity": "medium"
    },
    {
     "at": "2024-12-14T16:32:05Z",
     "severity": "high"
    },
    {
     "at": "2026-08-31T23:33:06Z",
     "severity": "high"
    },
    {
     "at": "2026-12-01T16:37:06Z",
     "severity": null
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "business_change",
     "severity": "high",
     "at": "2021-03-04T00:07:16Z",
     "title": "Business line changed"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-10-21T22:09:51Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-05-14T13:09:00Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "companyName": "InteractiveCrypto",
   "firstSeenAt": "2018-01-24T03:26:38Z",
   "lastCapturedAt": "2026-12-01T16:37:06Z"
  },
  {
   "domain": "investprotrading.com",
   "verificationId": "v_investprotrading.com_202612030937",
   "group": "case",
   "rings": [
    {
     "at": "2026-07-29T03:52:22Z",
     "severity": "high"
    },
    {
     "at": "2026-08-27T20:51:22Z",
     "severity": "medium"
    },
    {
     "at": "2026-09-02T16:40:25Z",
     "severity": null
    },
    {
     "at": "2026-10-30T22:29:04Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-08-26T08:50:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-22T12:01:34Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "young_site",
     "severity": "medium",
     "at": "2026-07-29T03:52:22Z",
     "title": "Site first seen recently"
    }
   ],
   "sharedIds": [],
   "companyName": "Invest Professional Trading",
   "firstSeenAt": "2026-07-29T03:52:22Z",
   "lastCapturedAt": "2026-10-30T22:29:04Z"
  },
  {
   "domain": "gettempcover.com",
   "verificationId": "v_gettempcover.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-07-28T00:01:17Z",
     "severity": "high"
    },
    {
     "at": "2026-08-11T15:32:17Z",
     "severity": null
    },
    {
     "at": "2026-09-22T22:51:16Z",
     "severity": null
    },
    {
     "at": "2026-10-25T10:35:17Z",
     "severity": null
    },
    {
     "at": "2026-11-27T20:55:17Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-02-12T10:18:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "young_site",
     "severity": "medium",
     "at": "2026-07-28T00:01:17Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-11-27T20:55:17Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-07-28T00:01:17Z",
   "lastCapturedAt": "2026-11-27T20:55:17Z"
  },
  {
   "domain": "greytrustsonline.com",
   "verificationId": "v_greytrustsonline.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:00:21.245Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-02-12T10:05:13Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:00:21.245Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:00:21.245Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:00:21.245Z",
   "lastCapturedAt": "2026-12-03T11:00:21.245Z"
  },
  {
   "domain": "niovi-cap.com",
   "verificationId": "v_niovi-cap.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:00:21.855Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-02-12T10:34:36Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:00:21.855Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:00:21.855Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:00:21.855Z",
   "lastCapturedAt": "2026-12-03T11:00:21.855Z"
  },
  {
   "domain": "pcp-claims.uk",
   "verificationId": "v_pcp-claims.uk_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:00:22.494Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-01-12T10:05:05Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:00:22.494Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:00:22.494Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:00:22.494Z",
   "lastCapturedAt": "2026-12-03T11:00:22.494Z"
  },
  {
   "domain": "ashbrookliving.com",
   "verificationId": "v_ashbrookliving.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-07-30T13:33:08Z",
     "severity": "high"
    },
    {
     "at": "2026-08-30T04:38:09Z",
     "severity": null
    },
    {
     "at": "2026-09-27T14:36:36Z",
     "severity": null
    },
    {
     "at": "2026-10-31T18:27:37Z",
     "severity": null
    },
    {
     "at": "2026-11-07T15:23:37Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-01-12T12:02:30Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "young_site",
     "severity": "medium",
     "at": "2026-07-30T13:33:08Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-11-07T15:23:37Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-07-30T13:33:08Z",
   "lastCapturedAt": "2026-11-07T15:23:37Z"
  },
  {
   "domain": "ba-prime.com",
   "verificationId": "v_ba-prime.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:00:34.810Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T09:53:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:00:34.810Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:00:34.810Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:00:34.810Z",
   "lastCapturedAt": "2026-12-03T11:00:34.810Z"
  },
  {
   "domain": "goldenbridgelimited.com",
   "verificationId": "v_goldenbridgelimited.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-09-27T11:26:02Z",
     "severity": "high"
    },
    {
     "at": "2026-10-29T10:01:05Z",
     "severity": null
    },
    {
     "at": "2026-11-30T04:20:10Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-09-27T11:26:02Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-02T09:01:23Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-09-27T11:26:02Z",
   "lastCapturedAt": "2026-11-30T04:20:10Z"
  },
  {
   "domain": "netassetlimited.com",
   "verificationId": "v_netassetlimited.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:00:54.957Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:00:54.957Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:00:54.957Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:00:54.957Z",
   "lastCapturedAt": "2026-12-03T11:00:54.957Z"
  },
  {
   "domain": "aixinvestment.com",
   "verificationId": "v_aixinvestment.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2020-07-05T03:48:15Z",
     "severity": null
    },
    {
     "at": "2021-03-07T07:51:51Z",
     "severity": "high"
    },
    {
     "at": "2021-09-20T22:15:58Z",
     "severity": null
    },
    {
     "at": "2022-05-18T18:43:17Z",
     "severity": null
    },
    {
     "at": "2022-12-01T09:08:25Z",
     "severity": null
    },
    {
     "at": "2023-09-22T00:26:48Z",
     "severity": null
    },
    {
     "at": "2025-04-19T00:56:18Z",
     "severity": "high"
    },
    {
     "at": "2025-09-09T09:12:38Z",
     "severity": null
    },
    {
     "at": "2026-01-14T19:40:37Z",
     "severity": null
    },
    {
     "at": "2026-08-30T13:24:31Z",
     "severity": "high"
    },
    {
     "at": "2026-12-01T05:03:46Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "high",
     "at": "2025-04-19T00:56:18Z",
     "title": "Address changed"
    },
    {
     "kind": "address_change",
     "severity": "high",
     "at": "2026-08-30T13:24:31Z",
     "title": "Address changed"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2021-04-23T15:01:56Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2020-07-05T03:48:15Z",
   "lastCapturedAt": "2026-12-01T05:03:46Z"
  },
  {
   "domain": "karavests.com",
   "verificationId": "v_karavests.com_202612031101",
   "group": "warned",
   "rings": [],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "no_history",
     "severity": "high",
     "at": "2026-12-03T11:01:06.282Z",
     "title": "No captures found"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-02T15:04:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:01:07.331Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": []
  },
  {
   "domain": "wixfordsecurities.com",
   "verificationId": "v_wixfordsecurities.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T10:04:14Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T10:04:58Z",
     "severity": null
    },
    {
     "at": "2026-12-03T11:01:07.287Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-27T11:52:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-02T15:04:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T10:04:14Z",
     "title": "No captures found"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T10:04:14Z",
   "lastCapturedAt": "2026-12-03T11:01:07.287Z"
  },
  {
   "domain": "globallegacycapitals.com",
   "verificationId": "v_globallegacycapitals.com_202612031101",
   "group": "warned",
   "rings": [],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "no_history",
     "severity": "high",
     "at": "2026-12-03T11:01:17.048Z",
     "title": "No captures found"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-20T15:07:19Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-02T15:04:00Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": []
  },
  {
   "domain": "yieldphase.net",
   "verificationId": "v_yieldphase.net_202612031101",
   "group": "warned",
   "rings": [],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "no_history",
     "severity": "high",
     "at": "2026-12-03T11:01:21.297Z",
     "title": "No captures found"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-02T15:04:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:01:22.689Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": []
  },
  {
   "domain": "multisfxhub.com",
   "verificationId": "v_multisfxhub.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-09-26T08:52:45Z",
     "severity": "high"
    },
    {
     "at": "2026-10-14T08:22:46Z",
     "severity": null
    },
    {
     "at": "2026-11-07T09:17:45Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-09-26T08:52:45Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-27T13:55:08Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-11-07T09:17:45Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-09-26T08:52:45Z",
   "lastCapturedAt": "2026-11-07T09:17:45Z"
  },
  {
   "domain": "capitalfundstd.com",
   "verificationId": "v_capitalfundstd.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-10-24T13:28:45Z",
     "severity": "high"
    },
    {
     "at": "2026-11-04T05:39:44Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:01:28.310Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-10-24T13:28:45Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-03-02T15:19:30Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-10-24T13:28:45Z",
   "lastCapturedAt": "2026-12-03T11:01:28.310Z"
  },
  {
   "domain": "congloballimited.com",
   "verificationId": "v_congloballimited.com_202612031101",
   "group": "warned",
   "rings": [],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "no_history",
     "severity": "high",
     "at": "2026-12-03T11:01:33.376Z",
     "title": "No captures found"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-02T15:04:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": []
  },
  {
   "domain": "westbournewealthproperty.com",
   "verificationId": "v_westbournewealthproperty.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:01:31.586Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-27T09:49:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:01:31.586Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:01:31.586Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:01:31.586Z",
   "lastCapturedAt": "2026-12-03T11:01:31.586Z"
  },
  {
   "domain": "atexcoin.com",
   "verificationId": "v_atexcoin.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-11-29T22:24:34Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:01:44.647Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-11-29T22:24:34Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-26T09:49:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:01:44.647Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-11-29T22:24:34Z",
   "lastCapturedAt": "2026-12-03T11:01:44.647Z"
  },
  {
   "domain": "captalassets.com",
   "verificationId": "v_captalassets.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-11-27T11:44:50Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:02:02.350Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-11-27T11:44:50Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-26T09:35:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-10T01:34:53Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-11-27T11:44:50Z",
   "lastCapturedAt": "2026-12-03T11:02:02.350Z"
  },
  {
   "domain": "nandportinvest.com",
   "verificationId": "v_nandportinvest.com_202612031101",
   "group": "warned",
   "rings": [
    {
     "at": "2026-09-16T01:40:02Z",
     "severity": "high"
    },
    {
     "at": "2026-10-31T06:17:04Z",
     "severity": "medium"
    },
    {
     "at": "2026-11-28T04:58:04Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-09-16T01:40:02Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-11-28T04:58:04Z",
     "title": "Merchant policies missing"
    },
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-12-01T12:40:19Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-09-16T01:40:02Z",
   "lastCapturedAt": "2026-11-28T04:58:04Z"
  },
  {
   "domain": "pytoxnetwork.com",
   "verificationId": "v_pytoxnetwork.com_202612031114",
   "group": "warned",
   "rings": [
    {
     "at": "2026-11-30T05:44:53Z",
     "severity": "high"
    },
    {
     "at": "2026-11-30T13:47:38Z",
     "severity": "high"
    },
    {
     "at": "2026-12-01T00:55:31Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:15:02.197Z",
     "severity": null
    },
    {
     "at": "2026-12-03T11:15:12Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-11-30T05:44:53Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-01T01:04:35Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-29T17:18:41Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-11-30T05:44:53Z",
   "lastCapturedAt": "2026-12-03T11:15:12Z"
  },
  {
   "domain": "bsfin-info.com",
   "verificationId": "v_bsfin-info.com_202612031102",
   "group": "warned",
   "rings": [],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "no_history",
     "severity": "high",
     "at": "2026-12-03T11:02:19.786Z",
     "title": "No captures found"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-26T09:43:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-01T01:04:35Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": []
  },
  {
   "domain": "westventuregreat.com",
   "verificationId": "v_westventuregreat.com_202612031114",
   "group": "warned",
   "rings": [
    {
     "at": "2026-11-15T19:31:50Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:15:02.973Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-11-15T19:31:50Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-26T09:46:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-01T01:04:35Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-11-15T19:31:50Z",
   "lastCapturedAt": "2026-12-03T11:15:02.973Z"
  },
  {
   "domain": "day-trader.net",
   "verificationId": "v_day-trader.net_202612031114",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:14:59.574Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-01T01:04:35Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:14:59.574Z",
     "title": "No captures found"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:14:59.574Z",
   "lastCapturedAt": "2026-12-03T11:14:59.574Z"
  },
  {
   "domain": "europe-coins.ltd",
   "verificationId": "v_europe-coins.ltd_202612031114",
   "group": "warned",
   "rings": [
    {
     "at": "2026-11-16T01:01:04Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:15:02.853Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-11-16T01:01:04Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:15:02.853Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-11-16T01:01:04Z",
   "lastCapturedAt": "2026-12-03T11:15:02.853Z"
  },
  {
   "domain": "e-tradeservice.ltd",
   "verificationId": "v_e-tradeservice.ltd_202612031115",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:15:14.686Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:15:14.686Z",
     "title": "No captures found"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:15:14.686Z",
     "title": "Merchant policies missing"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:15:14.686Z",
   "lastCapturedAt": "2026-12-03T11:15:14.686Z"
  },
  {
   "domain": "assetoracapital.com",
   "verificationId": "v_assetoracapital.com_202612031115",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T11:15:16.709Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-01T01:04:35Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "no_history",
     "severity": "medium",
     "at": "2026-12-03T11:15:16.709Z",
     "title": "No captures found"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-12-03T11:15:16.709Z",
   "lastCapturedAt": "2026-12-03T11:15:16.709Z"
  },
  {
   "domain": "reflex-minepro.org",
   "verificationId": "v_reflex-minepro.org_202612031115",
   "group": "warned",
   "rings": [
    {
     "at": "2026-10-10T08:41:01Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:15:30.051Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "young_site",
     "severity": "high",
     "at": "2026-10-10T08:41:01Z",
     "title": "Site first seen recently"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-01T01:04:35Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-29T17:18:41Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-10-10T08:41:01Z",
   "lastCapturedAt": "2026-12-03T11:15:30.051Z"
  },
  {
   "domain": "t-seedgrowth.com",
   "verificationId": "v_t-seedgrowth.com_202612031115",
   "group": "warned",
   "rings": [
    {
     "at": "2025-02-01T12:54:20Z",
     "severity": null
    },
    {
     "at": "2026-11-14T08:56:05Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T11:15:32.266Z",
     "severity": "medium"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-11-30T16:05:16Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "policies_missing",
     "severity": "medium",
     "at": "2026-12-03T11:15:32.266Z",
     "title": "Merchant policies missing"
    },
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-12-02T11:31:26Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2025-02-01T12:54:20Z",
   "lastCapturedAt": "2026-12-03T11:15:32.266Z"
  },
  {
   "domain": "revolut.com",
   "verificationId": "v_revolut.com_202612031115",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-07-23T13:04:25Z",
     "severity": null
    },
    {
     "at": "2017-11-23T11:08:37Z",
     "severity": null
    },
    {
     "at": "2018-02-24T10:21:50Z",
     "severity": null
    },
    {
     "at": "2022-05-16T07:37:35Z",
     "severity": null
    },
    {
     "at": "2023-05-28T00:11:32Z",
     "severity": null
    },
    {
     "at": "2024-04-14T04:01:39Z",
     "severity": "medium"
    },
    {
     "at": "2024-12-04T03:27:59Z",
     "severity": null
    },
    {
     "at": "2025-08-08T11:20:22Z",
     "severity": "low"
    },
    {
     "at": "2026-04-06T16:37:38Z",
     "severity": null
    },
    {
     "at": "2026-06-23T10:55:46Z",
     "severity": "low"
    },
    {
     "at": "2026-10-31T23:37:02Z",
     "severity": null
    },
    {
     "at": "2026-12-01T15:39:45Z",
     "severity": "medium"
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2024-04-14T04:01:39Z",
     "title": "Address changed"
    },
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2026-12-01T15:39:45Z",
     "title": "Address changed"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-22T11:03:56Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-07-23T13:04:25Z",
   "lastCapturedAt": "2026-12-01T15:39:45Z"
  },
  {
   "domain": "wise.com",
   "verificationId": "v_wise.com_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2021-02-26T03:55:12Z",
     "severity": null
    },
    {
     "at": "2021-04-20T17:14:53Z",
     "severity": null
    },
    {
     "at": "2021-07-31T16:58:37Z",
     "severity": null
    },
    {
     "at": "2021-09-24T11:44:38Z",
     "severity": null
    },
    {
     "at": "2022-01-16T18:19:56Z",
     "severity": null
    },
    {
     "at": "2024-03-21T20:38:59Z",
     "severity": "low"
    },
    {
     "at": "2026-02-28T16:58:34Z",
     "severity": "low"
    },
    {
     "at": "2026-04-22T21:16:29Z",
     "severity": null
    },
    {
     "at": "2026-06-30T23:39:30Z",
     "severity": null
    },
    {
     "at": "2026-08-31T23:54:31Z",
     "severity": "low"
    },
    {
     "at": "2026-10-31T23:35:31Z",
     "severity": "low"
    },
    {
     "at": "2026-12-01T16:39:32Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-03-25T20:48:47Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-09-29T19:11:44Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-26T09:57:30Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2021-02-26T03:55:12Z",
   "lastCapturedAt": "2026-12-01T16:39:32Z"
  },
  {
   "domain": "monzo.com",
   "verificationId": "v_monzo.com_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-08-28T13:58:54Z",
     "severity": null
    },
    {
     "at": "2017-10-20T03:55:13Z",
     "severity": null
    },
    {
     "at": "2018-03-24T19:45:59Z",
     "severity": null
    },
    {
     "at": "2019-01-18T07:59:12Z",
     "severity": null
    },
    {
     "at": "2019-09-15T16:30:46Z",
     "severity": null
    },
    {
     "at": "2020-08-05T19:05:52Z",
     "severity": null
    },
    {
     "at": "2021-09-17T09:03:01Z",
     "severity": null
    },
    {
     "at": "2024-09-10T20:11:09Z",
     "severity": null
    },
    {
     "at": "2025-07-10T13:20:21Z",
     "severity": "high"
    },
    {
     "at": "2026-05-31T18:40:17Z",
     "severity": null
    },
    {
     "at": "2026-08-31T10:00:19Z",
     "severity": null
    },
    {
     "at": "2026-11-05T01:36:17Z",
     "severity": "high"
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2026-12-03T10:11:15Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2025-08-07T20:34:28Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-10-09T07:02:21Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-08-28T13:58:54Z",
   "lastCapturedAt": "2026-11-05T01:36:17Z"
  },
  {
   "domain": "starlingbank.com",
   "verificationId": "v_starlingbank.com_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-07-28T12:22:44Z",
     "severity": null
    },
    {
     "at": "2017-06-23T03:16:21Z",
     "severity": null
    },
    {
     "at": "2018-03-18T17:18:35Z",
     "severity": null
    },
    {
     "at": "2019-03-18T22:25:36Z",
     "severity": null
    },
    {
     "at": "2019-09-22T01:44:35Z",
     "severity": null
    },
    {
     "at": "2020-06-04T04:46:25Z",
     "severity": null
    },
    {
     "at": "2021-04-15T23:18:06Z",
     "severity": null
    },
    {
     "at": "2022-05-18T19:40:04Z",
     "severity": null
    },
    {
     "at": "2023-09-29T10:37:02Z",
     "severity": "high"
    },
    {
     "at": "2024-12-05T09:38:56Z",
     "severity": "low"
    },
    {
     "at": "2026-04-22T21:16:23Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T07:25:03Z",
     "severity": null
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "high",
     "at": "2024-09-30T09:30:58Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-02-20T08:01:01Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-26T10:04:23Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-07-28T12:22:44Z",
   "lastCapturedAt": "2026-11-30T07:25:03Z"
  },
  {
   "domain": "tide.co",
   "verificationId": "v_tide.co_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-01-20T05:38:40Z",
     "severity": null
    },
    {
     "at": "2017-05-25T12:17:28Z",
     "severity": null
    },
    {
     "at": "2020-06-02T17:14:36Z",
     "severity": null
    },
    {
     "at": "2021-06-17T19:45:42Z",
     "severity": null
    },
    {
     "at": "2022-05-18T02:48:03Z",
     "severity": "low"
    },
    {
     "at": "2024-05-22T13:52:05Z",
     "severity": null
    },
    {
     "at": "2024-11-10T04:27:37Z",
     "severity": null
    },
    {
     "at": "2025-09-13T11:34:50Z",
     "severity": null
    },
    {
     "at": "2026-01-14T07:32:47Z",
     "severity": null
    },
    {
     "at": "2026-04-22T21:16:09Z",
     "severity": "low"
    },
    {
     "at": "2026-08-30T14:25:13Z",
     "severity": "low"
    },
    {
     "at": "2026-11-29T17:16:49Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-04-27T15:59:50Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2023-04-15T23:01:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-24T22:14:29Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2017-01-20T05:38:40Z",
   "lastCapturedAt": "2026-11-29T17:16:49Z"
  },
  {
   "domain": "allica.bank",
   "verificationId": "v_allica.bank_202612031109",
   "group": "licensed",
   "rings": [
    {
     "at": "2019-10-14T06:01:33Z",
     "severity": null
    },
    {
     "at": "2020-11-30T14:09:45Z",
     "severity": null
    },
    {
     "at": "2023-03-27T01:03:45Z",
     "severity": "medium"
    },
    {
     "at": "2023-12-06T11:19:11Z",
     "severity": null
    },
    {
     "at": "2024-05-18T01:46:48Z",
     "severity": null
    },
    {
     "at": "2024-12-03T02:19:08Z",
     "severity": null
    },
    {
     "at": "2025-03-15T14:06:16Z",
     "severity": null
    },
    {
     "at": "2026-02-07T13:09:16Z",
     "severity": "low"
    },
    {
     "at": "2026-05-30T06:36:31Z",
     "severity": "medium"
    },
    {
     "at": "2026-07-30T10:35:31Z",
     "severity": "low"
    },
    {
     "at": "2026-09-30T22:11:33Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T20:34:33Z",
     "severity": null
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2023-03-27T01:03:45Z",
     "title": "Address changed"
    },
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2026-05-30T06:36:31Z",
     "title": "Address changed"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-03-19T14:14:35Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2019-10-14T06:01:33Z",
   "lastCapturedAt": "2026-11-30T20:34:33Z"
  },
  {
   "domain": "zopa.com",
   "verificationId": "v_zopa.com_202612031109",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-06T20:13:26Z",
     "severity": null
    },
    {
     "at": "2018-03-19T08:54:49Z",
     "severity": null
    },
    {
     "at": "2020-06-06T06:37:08Z",
     "severity": null
    },
    {
     "at": "2020-11-27T07:46:14Z",
     "severity": null
    },
    {
     "at": "2021-04-15T18:06:34Z",
     "severity": null
    },
    {
     "at": "2021-11-29T23:24:10Z",
     "severity": null
    },
    {
     "at": "2022-08-15T00:25:54Z",
     "severity": null
    },
    {
     "at": "2023-12-01T16:38:40Z",
     "severity": null
    },
    {
     "at": "2025-09-07T09:11:30Z",
     "severity": null
    },
    {
     "at": "2026-03-22T20:59:31Z",
     "severity": null
    },
    {
     "at": "2026-08-30T15:49:31Z",
     "severity": "low"
    },
    {
     "at": "2026-12-01T05:45:36Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-21T21:04:19Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-16T08:51:20Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-06T20:13:26Z",
   "lastCapturedAt": "2026-12-01T05:45:36Z"
  },
  {
   "domain": "clear.bank",
   "verificationId": "v_clear.bank_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2018-02-20T20:53:57Z",
     "severity": null
    },
    {
     "at": "2018-07-17T03:24:37Z",
     "severity": null
    },
    {
     "at": "2020-08-12T01:42:38Z",
     "severity": "medium"
    },
    {
     "at": "2022-06-29T19:59:37Z",
     "severity": "medium"
    },
    {
     "at": "2026-01-22T21:38:15Z",
     "severity": null
    },
    {
     "at": "2026-02-28T14:40:07Z",
     "severity": null
    },
    {
     "at": "2026-05-31T05:39:17Z",
     "severity": null
    },
    {
     "at": "2026-06-28T07:54:19Z",
     "severity": null
    },
    {
     "at": "2026-07-27T13:42:25Z",
     "severity": null
    },
    {
     "at": "2026-08-31T10:25:20Z",
     "severity": null
    },
    {
     "at": "2026-10-29T10:34:20Z",
     "severity": "low"
    },
    {
     "at": "2026-11-27T09:25:21Z",
     "severity": "medium"
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2020-08-12T01:42:38Z",
     "title": "Address changed"
    },
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2022-06-29T19:59:37Z",
     "title": "Address changed"
    },
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2026-11-27T09:25:21Z",
     "title": "Address changed"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2018-02-20T20:53:57Z",
   "lastCapturedAt": "2026-11-27T09:25:21Z"
  },
  {
   "domain": "modulrfinance.com",
   "verificationId": "v_modulrfinance.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-01-19T12:58:44Z",
     "severity": null
    },
    {
     "at": "2018-01-18T13:54:52Z",
     "severity": null
    },
    {
     "at": "2018-06-21T00:15:53Z",
     "severity": null
    },
    {
     "at": "2019-12-14T23:59:38Z",
     "severity": null
    },
    {
     "at": "2020-06-05T06:50:17Z",
     "severity": null
    },
    {
     "at": "2024-08-08T22:36:09Z",
     "severity": null
    },
    {
     "at": "2024-12-12T08:15:59Z",
     "severity": "low"
    },
    {
     "at": "2026-03-11T03:39:29Z",
     "severity": null
    },
    {
     "at": "2026-06-19T18:03:34Z",
     "severity": "medium"
    },
    {
     "at": "2026-08-31T17:28:32Z",
     "severity": null
    },
    {
     "at": "2026-10-31T17:28:57Z",
     "severity": null
    },
    {
     "at": "2026-12-01T13:00:56Z",
     "severity": null
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2026-06-19T18:03:34Z",
     "title": "Address changed"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-01-19T10:20:29Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-07-30T16:00:52Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2017-01-19T12:58:44Z",
   "lastCapturedAt": "2026-12-01T13:00:56Z"
  },
  {
   "domain": "gocardless.com",
   "verificationId": "v_gocardless.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-06T18:18:20Z",
     "severity": null
    },
    {
     "at": "2018-01-17T00:45:57Z",
     "severity": null
    },
    {
     "at": "2018-08-15T15:30:00Z",
     "severity": null
    },
    {
     "at": "2020-04-02T22:35:35Z",
     "severity": "low"
    },
    {
     "at": "2021-05-11T23:23:08Z",
     "severity": null
    },
    {
     "at": "2022-01-17T21:57:56Z",
     "severity": null
    },
    {
     "at": "2025-03-27T23:16:51Z",
     "severity": null
    },
    {
     "at": "2025-07-08T13:35:20Z",
     "severity": null
    },
    {
     "at": "2026-04-20T08:48:00Z",
     "severity": "low"
    },
    {
     "at": "2026-07-31T10:32:27Z",
     "severity": "low"
    },
    {
     "at": "2026-09-17T14:07:40Z",
     "severity": "medium"
    },
    {
     "at": "2026-11-21T12:14:42Z",
     "severity": null
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-10-15T03:20:41Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-07-20T20:12:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-08-15T09:31:19Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-06T18:18:20Z",
   "lastCapturedAt": "2026-11-21T12:14:42Z"
  },
  {
   "domain": "truelayer.com",
   "verificationId": "v_truelayer.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-02-19T23:31:46Z",
     "severity": null
    },
    {
     "at": "2018-08-20T09:11:55Z",
     "severity": null
    },
    {
     "at": "2019-09-23T09:44:27Z",
     "severity": null
    },
    {
     "at": "2020-07-08T03:23:58Z",
     "severity": null
    },
    {
     "at": "2021-04-11T08:03:09Z",
     "severity": null
    },
    {
     "at": "2022-01-27T09:11:15Z",
     "severity": null
    },
    {
     "at": "2024-04-14T15:53:43Z",
     "severity": null
    },
    {
     "at": "2025-07-10T11:02:58Z",
     "severity": null
    },
    {
     "at": "2026-01-17T20:16:32Z",
     "severity": null
    },
    {
     "at": "2026-04-20T08:48:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-08-31T15:19:20Z",
     "severity": "medium"
    },
    {
     "at": "2026-11-30T01:37:20Z",
     "severity": null
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-06-01T01:42:40Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-10-14T00:00:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-10-04T03:41:53Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2017-02-19T23:31:46Z",
   "lastCapturedAt": "2026-11-30T01:37:20Z"
  },
  {
   "domain": "checkout.com",
   "verificationId": "v_checkout.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-14T03:41:20Z",
     "severity": null
    },
    {
     "at": "2017-10-19T12:43:33Z",
     "severity": null
    },
    {
     "at": "2018-12-10T19:48:41Z",
     "severity": null
    },
    {
     "at": "2019-12-06T23:11:05Z",
     "severity": null
    },
    {
     "at": "2021-07-25T13:29:09Z",
     "severity": null
    },
    {
     "at": "2022-11-28T07:58:58Z",
     "severity": null
    },
    {
     "at": "2023-05-28T19:49:19Z",
     "severity": null
    },
    {
     "at": "2024-02-21T01:22:40Z",
     "severity": null
    },
    {
     "at": "2026-01-12T16:35:24Z",
     "severity": null
    },
    {
     "at": "2026-04-22T21:16:20Z",
     "severity": "low"
    },
    {
     "at": "2026-08-19T12:53:40Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T07:25:57Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-16T20:50:58Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-08-14T10:39:27Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-21T01:29:02Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-14T03:41:20Z",
   "lastCapturedAt": "2026-11-30T07:25:57Z"
  },
  {
   "domain": "ebury.com",
   "verificationId": "v_ebury.com_202612031110",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-06T13:11:20Z",
     "severity": null
    },
    {
     "at": "2016-05-30T04:49:29Z",
     "severity": null
    },
    {
     "at": "2016-10-22T06:59:19Z",
     "severity": null
    },
    {
     "at": "2019-11-12T11:46:29Z",
     "severity": null
    },
    {
     "at": "2020-05-28T20:37:37Z",
     "severity": null
    },
    {
     "at": "2023-02-05T19:35:06Z",
     "severity": null
    },
    {
     "at": "2023-09-23T07:14:26Z",
     "severity": null
    },
    {
     "at": "2025-05-21T01:39:41Z",
     "severity": "low"
    },
    {
     "at": "2026-03-11T14:49:30Z",
     "severity": "medium"
    },
    {
     "at": "2026-07-30T21:44:31Z",
     "severity": null
    },
    {
     "at": "2026-09-30T15:20:45Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T00:42:46Z",
     "severity": null
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-07-28T00:00:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-02-04T09:41:51Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-12T07:07:45Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-06T13:11:20Z",
   "lastCapturedAt": "2026-11-30T00:42:46Z"
  },
  {
   "domain": "curve.com",
   "verificationId": "v_curve.com_202612031110_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2020-02-17T18:01:45Z",
     "severity": null
    },
    {
     "at": "2020-09-21T18:22:45Z",
     "severity": null
    },
    {
     "at": "2021-04-14T23:27:36Z",
     "severity": null
    },
    {
     "at": "2021-07-29T18:11:16Z",
     "severity": null
    },
    {
     "at": "2021-10-27T09:56:42Z",
     "severity": "low"
    },
    {
     "at": "2025-12-07T03:03:32Z",
     "severity": null
    },
    {
     "at": "2026-03-22T17:34:09Z",
     "severity": null
    },
    {
     "at": "2026-05-31T20:09:08Z",
     "severity": null
    },
    {
     "at": "2026-07-31T02:52:11Z",
     "severity": null
    },
    {
     "at": "2026-08-31T14:00:09Z",
     "severity": null
    },
    {
     "at": "2026-10-31T12:13:02Z",
     "severity": null
    },
    {
     "at": "2026-12-01T11:52:01Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2024-10-23T22:20:03Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2020-02-17T18:01:45Z",
   "lastCapturedAt": "2026-12-01T11:52:01Z"
  },
  {
   "domain": "kroo.com",
   "verificationId": "v_kroo.com_202612031110_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2020-05-24T22:47:02Z",
     "severity": null
    },
    {
     "at": "2021-09-18T03:40:55Z",
     "severity": null
    },
    {
     "at": "2022-01-23T09:18:21Z",
     "severity": null
    },
    {
     "at": "2022-12-04T22:21:59Z",
     "severity": null
    },
    {
     "at": "2023-02-01T18:03:07Z",
     "severity": null
    },
    {
     "at": "2023-06-01T11:10:33Z",
     "severity": null
    },
    {
     "at": "2023-11-30T08:05:16Z",
     "severity": "low"
    },
    {
     "at": "2025-05-17T18:05:47Z",
     "severity": "low"
    },
    {
     "at": "2026-03-08T19:17:02Z",
     "severity": null
    },
    {
     "at": "2026-07-30T08:17:17Z",
     "severity": null
    },
    {
     "at": "2026-09-30T17:22:16Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T01:23:16Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-05-28T12:19:23Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-01-19T00:01:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-12-08T12:42:52Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2020-05-24T22:47:02Z",
   "lastCapturedAt": "2026-11-30T01:23:16Z"
  },
  {
   "domain": "qonto.com",
   "verificationId": "v_qonto.com_202612031110_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2026-02-28T17:01:48Z",
     "severity": null
    },
    {
     "at": "2026-03-22T18:25:20Z",
     "severity": "low"
    },
    {
     "at": "2026-04-22T21:17:19Z",
     "severity": null
    },
    {
     "at": "2026-05-30T20:31:19Z",
     "severity": null
    },
    {
     "at": "2026-06-29T14:02:23Z",
     "severity": null
    },
    {
     "at": "2026-07-30T09:43:19Z",
     "severity": null
    },
    {
     "at": "2026-08-01T14:40:22Z",
     "severity": null
    },
    {
     "at": "2026-09-30T15:45:34Z",
     "severity": "low"
    },
    {
     "at": "2026-10-31T09:00:34Z",
     "severity": "low"
    },
    {
     "at": "2026-11-29T20:50:33Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-04-02T23:54:17Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-16T09:03:43Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-27T02:03:58Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-02-28T17:01:48Z",
   "lastCapturedAt": "2026-11-29T20:50:33Z"
  },
  {
   "domain": "n26.com",
   "verificationId": "v_n26.com_202612031111_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-07-25T15:49:08Z",
     "severity": null
    },
    {
     "at": "2016-08-25T18:23:22Z",
     "severity": null
    },
    {
     "at": "2017-02-20T13:06:03Z",
     "severity": null
    },
    {
     "at": "2017-04-23T11:45:39Z",
     "severity": null
    },
    {
     "at": "2017-05-23T16:46:38Z",
     "severity": null
    },
    {
     "at": "2026-03-21T16:28:52Z",
     "severity": null
    },
    {
     "at": "2026-04-22T21:16:11Z",
     "severity": "low"
    },
    {
     "at": "2026-06-29T13:08:12Z",
     "severity": null
    },
    {
     "at": "2026-07-30T19:35:14Z",
     "severity": null
    },
    {
     "at": "2026-08-31T15:49:13Z",
     "severity": "low"
    },
    {
     "at": "2026-10-31T16:48:12Z",
     "severity": null
    },
    {
     "at": "2026-11-30T21:47:10Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-13T08:11:57Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-05-20T07:33:36Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-07-25T15:49:08Z",
   "lastCapturedAt": "2026-11-30T21:47:10Z"
  },
  {
   "domain": "bunq.com",
   "verificationId": "v_bunq.com_202612031111_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-03-28T10:04:57Z",
     "severity": null
    },
    {
     "at": "2017-11-23T01:47:40Z",
     "severity": null
    },
    {
     "at": "2018-09-19T21:34:37Z",
     "severity": null
    },
    {
     "at": "2018-12-10T11:34:46Z",
     "severity": null
    },
    {
     "at": "2019-03-20T22:11:22Z",
     "severity": null
    },
    {
     "at": "2020-03-28T11:18:14Z",
     "severity": null
    },
    {
     "at": "2021-10-16T11:06:53Z",
     "severity": null
    },
    {
     "at": "2022-07-07T10:19:15Z",
     "severity": null
    },
    {
     "at": "2023-09-21T18:13:07Z",
     "severity": "low"
    },
    {
     "at": "2026-03-21T17:10:17Z",
     "severity": null
    },
    {
     "at": "2026-08-31T12:58:33Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T06:04:06Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2024-02-12T21:10:26Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-28T09:55:22Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2017-03-28T10:04:57Z",
   "lastCapturedAt": "2026-11-30T06:04:06Z"
  },
  {
   "domain": "lunar.app",
   "verificationId": "v_lunar.app_202612031111_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2026-02-28T16:59:53Z",
     "severity": "low"
    },
    {
     "at": "2026-03-12T14:22:17Z",
     "severity": null
    },
    {
     "at": "2026-05-30T06:38:19Z",
     "severity": null
    },
    {
     "at": "2026-06-20T23:27:42Z",
     "severity": null
    },
    {
     "at": "2026-08-20T17:48:19Z",
     "severity": null
    },
    {
     "at": "2026-09-29T04:42:49Z",
     "severity": null
    },
    {
     "at": "2026-10-31T14:49:19Z",
     "severity": null
    },
    {
     "at": "2026-11-29T08:11:19Z",
     "severity": null
    },
    {
     "at": "2026-12-01T10:19:18Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-07-07T23:16:28Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-02-28T16:59:53Z",
   "lastCapturedAt": "2026-12-01T10:19:18Z"
  },
  {
   "domain": "mollie.com",
   "verificationId": "v_mollie.com_202612031111_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2022-11-27T19:51:40Z",
     "severity": "low"
    },
    {
     "at": "2023-06-01T04:48:43Z",
     "severity": null
    },
    {
     "at": "2025-03-18T22:20:22Z",
     "severity": null
    },
    {
     "at": "2025-12-17T00:44:00Z",
     "severity": null
    },
    {
     "at": "2026-02-28T17:09:39Z",
     "severity": null
    },
    {
     "at": "2026-03-22T15:43:12Z",
     "severity": null
    },
    {
     "at": "2026-05-31T02:49:11Z",
     "severity": null
    },
    {
     "at": "2026-06-21T12:04:21Z",
     "severity": null
    },
    {
     "at": "2026-07-28T06:43:13Z",
     "severity": "low"
    },
    {
     "at": "2026-09-30T14:41:14Z",
     "severity": null
    },
    {
     "at": "2026-10-31T21:49:16Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T01:43:13Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2022-03-13T07:55:54Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-01T00:00:00Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-27T00:00:00Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2022-11-27T19:51:40Z",
   "lastCapturedAt": "2026-11-30T01:43:13Z"
  },
  {
   "domain": "adyen.com",
   "verificationId": "v_adyen.com_202612031112",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-07-25T04:16:57Z",
     "severity": null
    },
    {
     "at": "2017-03-26T18:44:01Z",
     "severity": null
    },
    {
     "at": "2018-06-23T11:56:21Z",
     "severity": "high"
    },
    {
     "at": "2021-04-15T17:36:44Z",
     "severity": null
    },
    {
     "at": "2022-01-16T09:43:04Z",
     "severity": null
    },
    {
     "at": "2022-10-06T09:57:38Z",
     "severity": "medium"
    },
    {
     "at": "2025-06-20T13:34:22Z",
     "severity": "low"
    },
    {
     "at": "2026-03-21T18:07:39Z",
     "severity": "low"
    },
    {
     "at": "2026-06-26T16:42:10Z",
     "severity": null
    },
    {
     "at": "2026-08-31T13:57:15Z",
     "severity": "low"
    },
    {
     "at": "2026-10-31T00:28:07Z",
     "severity": null
    },
    {
     "at": "2026-12-01T12:08:07Z",
     "severity": null
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "high",
     "at": "2018-06-23T11:56:21Z",
     "title": "Address changed"
    },
    {
     "kind": "address_change",
     "severity": "medium",
     "at": "2022-10-06T09:57:38Z",
     "title": "Address changed"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-15T17:31:03Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-07-25T04:16:57Z",
   "lastCapturedAt": "2026-12-01T12:08:07Z"
  },
  {
   "domain": "klarna.com",
   "verificationId": "v_klarna.com_202612031112",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-05T22:03:32Z",
     "severity": null
    },
    {
     "at": "2022-09-26T00:49:51Z",
     "severity": null
    },
    {
     "at": "2026-02-28T17:08:15Z",
     "severity": null
    },
    {
     "at": "2026-03-19T04:10:20Z",
     "severity": null
    },
    {
     "at": "2026-05-31T17:42:31Z",
     "severity": "low"
    },
    {
     "at": "2026-06-22T12:06:24Z",
     "severity": "low"
    },
    {
     "at": "2026-11-29T21:59:08Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-08-26T14:01:46Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-06-06T00:43:18Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-05T22:03:32Z",
   "lastCapturedAt": "2026-11-29T21:59:08Z"
  },
  {
   "domain": "swan.io",
   "verificationId": "v_swan.io_202612031112",
   "group": "licensed",
   "rings": [
    {
     "at": "2019-03-25T20:29:57Z",
     "severity": null
    },
    {
     "at": "2021-05-14T22:54:02Z",
     "severity": null
    },
    {
     "at": "2022-05-20T16:33:05Z",
     "severity": null
    },
    {
     "at": "2022-08-14T22:19:13Z",
     "severity": null
    },
    {
     "at": "2025-02-12T00:57:42Z",
     "severity": null
    },
    {
     "at": "2025-06-18T21:18:06Z",
     "severity": null
    },
    {
     "at": "2026-01-15T15:23:35Z",
     "severity": null
    },
    {
     "at": "2026-03-10T10:31:19Z",
     "severity": null
    },
    {
     "at": "2026-06-30T14:40:18Z",
     "severity": null
    },
    {
     "at": "2026-07-30T16:28:18Z",
     "severity": null
    },
    {
     "at": "2026-09-27T17:48:48Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T13:39:49Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-21T10:37:23Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-28T16:19:44Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2019-03-25T20:29:57Z",
   "lastCapturedAt": "2026-11-30T13:39:49Z"
  },
  {
   "domain": "treezor.com",
   "verificationId": "v_treezor.com_202612031112_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-02-22T11:40:38Z",
     "severity": null
    },
    {
     "at": "2018-01-18T07:21:14Z",
     "severity": null
    },
    {
     "at": "2022-07-04T05:12:12Z",
     "severity": null
    },
    {
     "at": "2024-02-24T08:11:40Z",
     "severity": null
    },
    {
     "at": "2025-03-24T03:28:15Z",
     "severity": null
    },
    {
     "at": "2025-09-15T22:12:32Z",
     "severity": null
    },
    {
     "at": "2026-02-28T17:02:57Z",
     "severity": null
    },
    {
     "at": "2026-03-11T06:59:23Z",
     "severity": null
    },
    {
     "at": "2026-06-28T11:09:24Z",
     "severity": null
    },
    {
     "at": "2026-08-30T03:25:23Z",
     "severity": null
    },
    {
     "at": "2026-09-23T01:22:23Z",
     "severity": "low"
    },
    {
     "at": "2026-11-30T00:24:24Z",
     "severity": "low"
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "policies_missing",
     "severity": "low",
     "at": "2026-11-30T00:24:24Z",
     "title": "Merchant policies missing"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-21T10:37:21Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2017-02-22T11:40:38Z",
   "lastCapturedAt": "2026-11-30T00:24:24Z"
  },
  {
   "domain": "mangopay.com",
   "verificationId": "v_mangopay.com_202612031112_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-09T03:01:05Z",
     "severity": null
    },
    {
     "at": "2018-01-19T05:16:45Z",
     "severity": null
    },
    {
     "at": "2019-02-16T03:26:56Z",
     "severity": null
    },
    {
     "at": "2021-04-21T08:42:39Z",
     "severity": null
    },
    {
     "at": "2023-05-30T00:14:56Z",
     "severity": null
    },
    {
     "at": "2024-05-22T07:35:24Z",
     "severity": null
    },
    {
     "at": "2025-03-15T18:16:51Z",
     "severity": "low"
    },
    {
     "at": "2026-02-28T13:57:24Z",
     "severity": "low"
    },
    {
     "at": "2026-05-31T06:37:13Z",
     "severity": null
    },
    {
     "at": "2026-08-31T06:05:15Z",
     "severity": "low"
    },
    {
     "at": "2026-10-29T08:03:37Z",
     "severity": "low"
    },
    {
     "at": "2026-12-01T11:13:37Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-11-25T22:32:46Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-20T05:07:23Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-21T01:18:18Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-09T03:01:05Z",
   "lastCapturedAt": "2026-12-01T11:13:37Z"
  },
  {
   "domain": "paysera.com",
   "verificationId": "v_paysera.com_202612031113_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2024-06-03T09:04:19Z",
     "severity": "low"
    },
    {
     "at": "2024-06-07T11:49:01Z",
     "severity": "low"
    },
    {
     "at": "2026-05-20T04:40:34Z",
     "severity": null
    },
    {
     "at": "2026-05-21T15:54:33Z",
     "severity": "low"
    },
    {
     "at": "2026-11-15T00:09:59Z",
     "severity": "low"
    },
    {
     "at": "2026-11-24T06:03:05Z",
     "severity": null
    },
    {
     "at": "2026-11-27T00:22:49Z",
     "severity": null
    },
    {
     "at": "2026-11-27T07:13:37Z",
     "severity": null
    },
    {
     "at": "2026-11-27T09:37:06Z",
     "severity": null
    },
    {
     "at": "2026-11-30T18:03:35Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-17T20:25:52Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2025-02-12T16:53:51Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-11-21T02:03:01Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2024-06-03T09:04:19Z",
   "lastCapturedAt": "2026-11-30T18:03:35Z"
  },
  {
   "domain": "satispay.com",
   "verificationId": "v_satispay.com_202612031113",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-11T10:30:00Z",
     "severity": null
    },
    {
     "at": "2017-06-24T01:39:35Z",
     "severity": null
    },
    {
     "at": "2018-04-23T00:05:54Z",
     "severity": null
    },
    {
     "at": "2026-02-28T17:08:38Z",
     "severity": "low"
    },
    {
     "at": "2026-03-21T16:51:39Z",
     "severity": null
    },
    {
     "at": "2026-05-30T10:31:17Z",
     "severity": "low"
    },
    {
     "at": "2026-07-30T18:02:16Z",
     "severity": "high"
    },
    {
     "at": "2026-08-01T22:43:16Z",
     "severity": null
    },
    {
     "at": "2026-09-30T19:56:49Z",
     "severity": "low"
    },
    {
     "at": "2026-10-30T08:58:50Z",
     "severity": "low"
    },
    {
     "at": "2026-11-29T04:53:49Z",
     "severity": null
    },
    {
     "at": "2026-12-01T05:49:51Z",
     "severity": null
    }
   ],
   "riskBand": "escalate",
   "topFlags": [
    {
     "kind": "address_change",
     "severity": "high",
     "at": "2026-07-30T18:02:16Z",
     "title": "Address changed"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-06-09T22:34:13Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-07-17T06:48:10Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-02-11T10:30:00Z",
   "lastCapturedAt": "2026-12-01T05:49:51Z"
  },
  {
   "domain": "trustly.com",
   "verificationId": "v_trustly.com_202612031113",
   "group": "licensed",
   "rings": [
    {
     "at": "2026-03-05T17:01:24Z",
     "severity": "medium"
    },
    {
     "at": "2026-05-27T23:48:30Z",
     "severity": null
    },
    {
     "at": "2026-06-18T23:01:31Z",
     "severity": null
    },
    {
     "at": "2026-07-29T11:05:33Z",
     "severity": null
    },
    {
     "at": "2026-08-27T21:48:41Z",
     "severity": "low"
    },
    {
     "at": "2026-09-28T12:16:44Z",
     "severity": null
    },
    {
     "at": "2026-10-28T15:24:46Z",
     "severity": null
    },
    {
     "at": "2026-11-29T04:03:45Z",
     "severity": null
    },
    {
     "at": "2026-12-01T07:06:46Z",
     "severity": null
    }
   ],
   "riskBand": "review",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2026-05-23T03:05:13Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "medium",
     "at": "2024-08-13T18:33:37Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-09-04T10:39:09Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2026-03-05T17:01:24Z",
   "lastCapturedAt": "2026-12-01T07:06:46Z"
  },
  {
   "domain": "pleo.io",
   "verificationId": "v_pleo.io_202612031113_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-08-26T08:25:27Z",
     "severity": null
    },
    {
     "at": "2016-09-26T00:11:52Z",
     "severity": null
    },
    {
     "at": "2017-06-26T00:13:31Z",
     "severity": null
    },
    {
     "at": "2018-01-17T08:29:26Z",
     "severity": null
    },
    {
     "at": "2020-04-06T18:16:08Z",
     "severity": "low"
    },
    {
     "at": "2026-03-22T21:31:12Z",
     "severity": "low"
    },
    {
     "at": "2026-04-23T18:02:44Z",
     "severity": null
    },
    {
     "at": "2026-06-29T16:08:12Z",
     "severity": "low"
    },
    {
     "at": "2026-07-30T10:21:12Z",
     "severity": null
    },
    {
     "at": "2026-08-31T14:49:12Z",
     "severity": "low"
    },
    {
     "at": "2026-10-30T20:38:13Z",
     "severity": null
    },
    {
     "at": "2026-11-29T21:00:11Z",
     "severity": null
    }
   ],
   "riskBand": "no_findings",
   "topFlags": [
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-02-05T10:55:08Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-03-31T13:18:12Z",
     "title": "Adverse media mention"
    },
    {
     "kind": "adverse_media",
     "severity": "low",
     "at": "2026-10-21T10:37:26Z",
     "title": "Adverse media mention"
    }
   ],
   "sharedIds": [],
   "firstSeenAt": "2016-08-26T08:25:27Z",
   "lastCapturedAt": "2026-11-29T21:00:11Z"
  }
 ]
}

export const alertsFixture: WatchAlert[] = [
 {
  "id": "al_fixture_1",
  "domain": "strata-demo-merchant.pwfwnrw5ws.workers.dev",
  "verificationId": "v_strata-demo-merchant.pwfwnrw5ws.workers.dev_fixture",
  "at": "2026-12-04T09:30:00Z",
  "dueBy": "2026-12-07T09:30:00Z",
  "kind": "site_changed",
  "severity": "high",
  "title": "Business line changed",
  "summary": "Handmade oak furniture \u2192 crypto investment plans",
  "status": "open",
  "sources": [
   {
    "url": "https://strata-demo-merchant.pwfwnrw5ws.workers.dev/",
    "capturedAt": "2026-12-04T09:30:00Z"
   }
  ]
 },
 {
  "id": "al_fixture_0",
  "domain": "holvi.com",
  "verificationId": "v_holvi.com_202612030936",
  "at": "2026-12-03T16:00:00Z",
  "dueBy": "2026-12-06T16:00:00Z",
  "kind": "site_changed",
  "severity": "low",
  "title": "Homepage text updated",
  "status": "reviewed",
  "sources": [
   {
    "url": "https://holvi.com/",
    "capturedAt": "2026-12-03T16:00:00Z"
   }
  ]
 }
]

