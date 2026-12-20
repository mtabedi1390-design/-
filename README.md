# Qrypt Quantum Hafez Number Selector

A single-action number selector crafted as a Persian minakari-and-gold artifact. The native **PySide6 desktop application** is in `qrypt_hafez/`; a standards-equivalent **Next.js fullstack preview** is included for browser use. Both select one integer uniformly from **1 through 495** using validated Qrypt output and exact 128-bit rejection sampling. Neither implementation has a local random fallback.

## Quick start — native Python desktop app

Python 3.11+ is recommended.

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
python -m pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
```

Edit `.env` **locally** and replace `QRYPT_EAAS_TOKEN` with the token from your Qrypt portal. Never paste a real token into source, chat, or version control. Then run:

```bash
python -m qrypt_hafez
```

The window opens without making a request. Select **Request a number** only when ready. If configuration or transport fails, the app shows an error and no number. Network work runs on a `QThread`; repeated clicks are locked and shutdown waits for an active request.

## Recommended configuration — hosted cloud EaaS

For the normal hosted Qrypt service, use these values:

| Environment variable | Value | Required? |
|---|---|---|
| `QRYPT_INTERFACE` | `cloud` | Recommended; defaults to cloud |
| `QRYPT_EAAS_TOKEN` | Your current Qrypt access token | **Yes** |
| `QRYPT_APPLIANCE_URL` | Leave unset/empty | No; only for an actual appliance |
| `QRYPT_ITEM_COUNT` | `495` | Optional; defaults to 495 |
| `QRYPT_LIVE_TEST` | `0` | Keep disabled in normal app runs |

The five variables above are not five credentials. Only `QRYPT_EAAS_TOKEN` is a secret for the cloud configuration. `QRYPT_APPLIANCE_URL` is required only when `QRYPT_INTERFACE=appliance`. `QRYPT_LIVE_TEST=1` is an explicit opt-in for manual live integration tests; it should remain `0` in ordinary deployments.

The supplied `.env.example` contains safe placeholders and defaults. Copy it to `.env` locally, then add the token privately. The root `.gitignore` excludes `.env` and other local secret files.

## Choose the actual Qrypt interface

The official documentation was consulted before implementation:

- [Hosted cloud EaaS](https://docs.qrypt.com/eaas/)
- [Quantum Entropy Appliance API](https://docs.qrypt.com/eaas/appliance/)

These services are **not interchangeable**:

| Configuration | Documented request | Documented response | Authentication |
|---|---|---|---|
| `QRYPT_INTERFACE=cloud` (default) | `GET https://api-eus.qrypt.com/api/v1/quantum-entropy?size=1` | `size: 1`; `random`: one Base64 string decoding to exactly 1,024 bytes | `Authorization: Bearer <QRYPT_EAAS_TOKEN>` and `Accept: application/json` |
| `QRYPT_INTERFACE=appliance` | `POST <QRYPT_APPLIANCE_URL>` with `{"block_size":16,"block_count":1}` | `entropy`: one Base64 string decoding to exactly 16 bytes | The published appliance schema defines no auth header; use your deployment's network controls and TLS |

For an appliance, set the full endpoint, for example `QRYPT_APPLIANCE_URL=https://qea.internal.example/api/v1/entropy`. The app does not guess credentials, auto-detect protocols, or reuse cloud authentication against an appliance.

Cloud EaaS has a 1,024-byte minimum block. For **each fresh sample**, exactly its first **16 bytes (128 bits)** are consumed and the other **1,008 bytes are discarded**. The audit view reports aggregate bytes received, consumed, and discarded, plus request count; it never claims that only 16 bytes were received from cloud EaaS.

Other local configuration:

- `QRYPT_TIMEOUT_MS=12000` — 1,000–30,000 ms; HTTP connect/read timeouts are applied.
- `QRYPT_CLOUD_URL` — optional compatible cloud endpoint override; HTTPS is required.

## Selection mathematics

For each fresh 16-byte sample, the app interprets bytes as an unsigned **128-bit big-endian** integer `R`. With `M = 2^128` and eligible outcome count `N`:

```text
L = floor(M / N) × N
accept only when R < L
index = (R mod N) + 1
```

A rejected sample is never mapped. The app obtains a **fresh Qrypt block** and tries again, up to a controlled limit of eight attempts. It does not use `random`, `random.choice`, seeds, clocks, process IDs, timestamps, or interaction data as entropy. Timestamps are audit metadata only.

## Scientific audit, request protection, and security

The public selection endpoint accepts only the application's same-origin action request. It checks the `Origin` / Fetch Metadata headers when present and requires the `X-Hafez-Action: select` request header, which blocks ordinary cross-site form submissions.

A best-effort per-client limiter allows at most 10 selection requests per minute, with a 2-second minimum interval. It uses Vercel's edge-provided client-IP header and keeps only short-lived in-memory counters; it does not store IPs in the audit database. Because Vercel serverless instances do not share memory, this is an abuse-friction layer rather than a globally enforced quota. A high-traffic deployment should add a shared edge/KV limiter.

The application also sends defensive response headers (MIME sniffing, framing, referrer, and permissions policies) and respects reduced-motion preferences.


The expandable **Selection record** shows the provider, actual API interface, UTC timestamps, byte accounting, entropy size, algorithm, eligible outcomes, selected 1-based index, rejection count, and request count. A successful response means validated provider output and schema—not independent verification of the entropy source. No statistical test is claimed for an individual sample.

- Tokens are read only from the environment / local `.env` and are never logged, displayed, returned, or persisted.
- Raw entropy and accepted samples are not written to audit storage.
- Strict canonical Base64, response schemas, status codes, and exact byte lengths are validated.
- Provider errors are sanitized. HTTP failures are not automatically retried; the user can retry explicitly.
- Unverified/mock sources are refused by the selection core and cannot be labeled as genuine Qrypt output.
- `.env` is excluded by `.gitignore`; `.env.example` contains only a placeholder token.
- The native app keeps its record in the current session.

## Automated tests

### Native Python — deterministic mocked tests

```bash
npm run test:python
```

Tests cover big-endian conversion, acceptance limits, inclusive mapping, equal residue counts, fresh acquisition after rejection, byte accounting, malformed/empty responses, incorrect lengths, invalid credentials, network failures, and refusal of fallback sources.

### Web core, transports, and request guards — deterministic tests

```bash
npm run test:web
```

### Optional real-service integration — explicit opt-in only

Only run these with a valid credential and the compatible endpoint configured. Live tests consume real provider entropy.

```bash
QRYPT_LIVE_TEST=1 python -m pytest python-tests/test_live.py
QRYPT_LIVE_TEST=1 npx tsx --test web-tests/live.test.ts
```

Without `QRYPT_LIVE_TEST=1`, live tests are skipped and clearly reported as such. Keep the variable at `0` in normal app deployments.

## Browser / fullstack preview

```bash
npm install
cp .env.example .env               # configure the Qrypt variables
npm run dev
```

For production: `npm run build`, then `npm run start`.

`POST /api/select` performs entropy acquisition and selection entirely on the server; the token never enters the browser bundle. PostgreSQL is **optional** and is used only to persist web selection audit metadata. If `DATABASE_URL` is absent or the database is unavailable, a valid Qrypt selection still succeeds and the response explicitly reports `auditPersisted: false`. The health endpoint reports database status separately.

## Project map

```text
qrypt_hafez/           Native PySide6 app, painted vector artwork, worker lifecycle
  selection.py         Exact 128-bit integer mathematics
  qrypt.py             Documented cloud and appliance HTTP clients
  ui.py                Desktop artifact and scientific audit view
python-tests/          Mocked pytest suite plus opt-in live test
src/                   Next.js preview using the same rigorous protocol
web-tests/             Mocked node:test suite plus opt-in live test
.env.example           Safe placeholder configuration
.gitignore             Excludes local secrets and build artifacts
requirements.txt       Minimal native runtime and test dependencies
```
