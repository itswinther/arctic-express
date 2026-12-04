// Forest + watchlist fixture (dev only, until GET /api/forest and /api/watchlist answer).
// Generated from evidence/eval-202612031100.json (domains, captures, first-seen dates, flags) and data/cases/*.json.
// Ring dates of the evaluated firms are spread evenly between first-seen and 2026-12-03 (the eval file keeps only the count).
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
     "at": "2026-07-28T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2026-08-29T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-09-30T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-11-01T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "greytrustsonline.com",
   "verificationId": "v_greytrustsonline.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "niovi-cap.com",
   "verificationId": "v_niovi-cap.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "pcp-claims.uk",
   "verificationId": "v_pcp-claims.uk_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "ashbrookliving.com",
   "verificationId": "v_ashbrookliving.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-07-30T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2026-08-30T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-10-01T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-11-01T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
     "severity": null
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "ba-prime.com",
   "verificationId": "v_ba-prime.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "goldenbridgelimited.com",
   "verificationId": "v_goldenbridgelimited.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-09-27T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2026-10-30T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T00:00:00Z",
     "severity": "medium"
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "netassetlimited.com",
   "verificationId": "v_netassetlimited.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "aixinvestment.com",
   "verificationId": "v_aixinvestment.com_202612031100",
   "group": "warned",
   "rings": [
    {
     "at": "2020-07-05T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-02-24T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2021-10-16T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-06-07T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-01-27T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-09-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-05-10T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-12-30T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2025-08-21T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-04-12T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T00:00:00Z",
     "severity": null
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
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
     "at": "2026-12-03T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2026-12-03T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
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
   "domain": "revolut.com",
   "verificationId": "v_revolut.com_202612031115",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-07-23T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-07-02T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-06-11T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-05-21T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-04-29T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-04-08T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-03-18T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-02-25T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-02-04T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2025-01-13T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-12-23T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
     "severity": null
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "wise.com",
   "verificationId": "v_wise.com_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2021-02-26T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-09-05T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-03-15T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-09-23T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-04-02T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-10-11T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-04-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-10-28T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-05-07T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2025-11-15T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-05-25T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "monzo.com",
   "verificationId": "v_monzo.com_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-08-28T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-08-03T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-07-10T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-06-16T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-05-22T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-04-28T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-04-03T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-03-10T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-02-14T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-01-20T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2025-12-27T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "starlingbank.com",
   "verificationId": "v_starlingbank.com_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-07-28T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-07-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-06-15T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-05-24T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-05-02T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-04-11T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-03-20T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-02-27T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-02-06T00:00:00Z",
     "severity": "high"
    },
    {
     "at": "2025-01-14T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2025-12-24T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "tide.co",
   "verificationId": "v_tide.co_202612031108_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-01-20T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-12-13T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-11-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-09-29T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-08-22T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-07-16T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-06-08T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2023-05-02T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-03-25T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-02-15T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-01-09T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "allica.bank",
   "verificationId": "v_allica.bank_202612031109",
   "group": "licensed",
   "rings": [
    {
     "at": "2019-10-14T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-06-07T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-01-30T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-09-24T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-05-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-01-11T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2023-09-05T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-04-29T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-12-22T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-08-16T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-04-10T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "zopa.com",
   "verificationId": "v_zopa.com_202612031109",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-01-30T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-01-24T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-01-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-01-13T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-01-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-01-01T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-12-26T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-12-20T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-12-14T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-12-08T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "clear.bank",
   "verificationId": "v_clear.bank_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2018-02-20T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-12-08T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-09-26T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-07-13T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2021-05-01T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-02-17T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2022-12-05T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-09-23T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2024-07-11T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-04-28T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-02-14T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
     "severity": null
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "modulrfinance.com",
   "verificationId": "v_modulrfinance.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-01-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-12-12T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-11-05T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-09-29T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-08-21T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-07-15T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-06-08T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-05-02T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-03-24T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-02-15T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-01-09T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "gocardless.com",
   "verificationId": "v_gocardless.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-01-30T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-01-24T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-01-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-01-13T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2021-01-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-01-01T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-12-26T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-12-20T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-12-14T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-12-08T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "truelayer.com",
   "verificationId": "v_truelayer.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2017-02-19T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-01-09T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-11-30T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-10-21T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-09-10T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-08-01T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-06-22T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-05-13T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-04-02T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-02-21T00:00:00Z",
     "severity": null
    },
    {
     "at": "2026-01-12T00:00:00Z",
     "severity": "medium"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
  },
  {
   "domain": "checkout.com",
   "verificationId": "v_checkout.com_202612031109_2",
   "group": "licensed",
   "rings": [
    {
     "at": "2016-02-14T00:00:00Z",
     "severity": null
    },
    {
     "at": "2017-02-06T00:00:00Z",
     "severity": null
    },
    {
     "at": "2018-01-31T00:00:00Z",
     "severity": null
    },
    {
     "at": "2019-01-24T00:00:00Z",
     "severity": null
    },
    {
     "at": "2020-01-18T00:00:00Z",
     "severity": null
    },
    {
     "at": "2021-01-11T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-01-04T00:00:00Z",
     "severity": null
    },
    {
     "at": "2022-12-29T00:00:00Z",
     "severity": null
    },
    {
     "at": "2023-12-23T00:00:00Z",
     "severity": null
    },
    {
     "at": "2024-12-15T00:00:00Z",
     "severity": null
    },
    {
     "at": "2025-12-09T00:00:00Z",
     "severity": "low"
    },
    {
     "at": "2026-12-03T00:00:00Z",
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
   "lastCapturedAt": "2026-12-03T00:00:00Z"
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

