# SaaS TCO Quick Estimator by SaaSTCO (Chrome Extension)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-brightgreen.svg)](manifest.json)
[![Permissions: None](https://img.shields.io/badge/Permissions-None-success.svg)](manifest.json)

A lightweight, zero-permission Manifest V3 Chrome extension to decompose true annual **B2B SaaS Total Cost of Ownership (TCO)** by team headcount—revealing **AI add-on costs, SAML SSO tax, seat-bucket phantom seats, US VoIP telecom taxes, and Year-1 onboarding fees**.

Powered by the verified SaaS pricing benchmarks at **[saastco.com](https://saastco.com/)**.

## Included Tools & Cost Drivers

- **Messaging & Wiki**: Slack (Pro → Business+ SSO + Slack AI), Notion (Plus → Business bundled SSO + AI)
- **CRM**: HubSpot Sales Hub (Pro + $1,500 onboarding), Salesforce (Einstein/Agentforce AI), monday CRM (fixed seat buckets)
- **VoIP & Helpdesk**: RingCentral (~18% telecom tax + 10DLC), Quo / OpenPhone (4% tax + 10DLC), Zendesk Suite (Copilot AI + SSO)
- **Project Management**: Asana (5-seat increment buckets + AI Studio), ClickUp (Brain AI + SSO)

## TCO Decomposition Formula

```text
billedSeats     = nextSeatBucket(max(actualSeats, seatMinimum))
activeBase      = actualSeats × seatRate × 12
bucketWaste     = (billedSeats - actualSeats) × seatRate × 12
ssoTax          = includeSso ? billedSeats × ssoTaxPerSeat × 12 : 0
aiAddon         = (includeAi && !(includeSso && ssoIncludesAi))
                    ? billedSeats × aiAddonPerSeat × 12 : 0
telecomTaxes    = includeHidden ? (activeBase + bucketWaste + ssoTax + aiAddon) × telecomTaxPct : 0
year1TotalTCO   = activeBase + bucketWaste + ssoTax + aiAddon + telecomTaxes + onboardingYear1
```

## Build & Test Locally

Requires Node.js >= 20 and `zip`/`unzip`.

```bash
npm run build   # Builds dist/ and release/saastco-extension-v1.0.0.zip
npm test        # Runs unit tests + MV3 manifest & zip verification
```

### Load Unpacked in Chrome / Edge
1. Run `npm run build`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` directory.

## Links

- Full 26-Vendor SaaS TCO Calculator: [https://saastco.com/](https://saastco.com/)
- Privacy Policy: [https://saastco.com/privacy](https://saastco.com/privacy)
- License: [MIT](LICENSE)
