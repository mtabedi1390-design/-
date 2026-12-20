# Qrypt · Quantum Hafez Selector

A Persian-first, bilingual Hafez number selector. It draws one integer from 1 through 495 using Qrypt entropy. The browser UI uses Vazirmatn for Persian text and Noto Naskh Arabic for the Hafez calligraphy. A language switch is available in the header. Each successful result includes a direct Ganjoor URL for that ghazal, in the form https://ganjoor.net/hafez/ghazal/sh326.

## Qrypt integrations

The application keeps two cloud protocols separate.

### Existing hosted EaaS (current production configuration)

- Environment variable: QRYPT_EAAS_TOKEN
- Endpoint: GET https://api-eus.qrypt.com/api/v1/quantum-entropy?size=1
- Authentication: Authorization: Bearer token
- Response: one Base64 random block decoding to 1,024 bytes.
- The selector uses a 16-byte, 128-bit candidate from the response.

The legacy hosted endpoint documents a minimum request of one kibibyte. It cannot be asked for a 2-byte response by reducing its size parameter. See https://docs.qrypt.com/eaas/.

### New Developer Portal EaaS (optional compact mode)

- Environment variable: QRYPT_API_TOKEN
- Endpoint: POST https://eaas-aws.qrypt.com/api/v1/entropy
- Authentication: X-API-Key
- Request body used here: block_size=2, block_count=1.
- The returned 2 bytes become one 16-bit candidate for the 495-way draw.

The official public Developer page shows this API endpoint, the X-API-Key header and a 32-byte request example. The exact minimum block size supported by the hosted endpoint is not publicly specified on that page. The 2-byte request is implemented as an opt-in and is not assumed to be active until a Developer Portal key is added to the deployment and the live request is verified. If Qrypt rejects the requested block size, the app fails closed; it does not switch silently to the old endpoint or a local random generator. See https://www.qrypt.com/developers/.

The separate on-prem Qrypt Appliance OpenAPI schema explicitly describes block sizes from 1 to 1,024 bytes, but that is not proof of the minimum accepted by the hosted Developer EaaS endpoint. See https://docs.qrypt.com/eaas/appliance/.

When both keys are configured, QRYPT_API_TOKEN takes precedence for the web application. QRYPT_EAAS_TOKEN remains in place as the existing legacy credential. Do not copy secret values into source control or chat.

## Sampling mathematics

For the optional compact mode, a 16-bit candidate R is sampled from 0 through 65,535. For N=495, the application accepts R below 65,340 and rejects the remaining 196 values. Every accepted outcome has exactly 132 preimages, so the mapping is unbiased conditional on a uniform 16-bit input:

L = floor(2^16 / 495) × 495 = 65,340
index = (R mod 495) + 1

The rejection probability is 196/65,536, approximately 0.299%. Candidate width is not an independent measurement of the entropy source's min-entropy.

The legacy integration retains 128-bit rejection sampling. Both integrations fail closed and never use a local random fallback.

## Configuration

Copy .env.example to .env for local development and configure credentials privately. Set QRYPT_API_TOKEN only after creating a key at https://www.qrypt.com/developers/. Until then, the current legacy QRYPT_EAAS_TOKEN path remains active.

The optional DATABASE_URL is used only for durable audit persistence; selection does not depend on it.

## Tests

- npm run typecheck
- npm run lint
- npm run test:web
- npm run test:python
- npm run build

Live Qrypt tests are opt-in and consume real provider output. Keep QRYPT_LIVE_TEST=0 in ordinary deployments.
