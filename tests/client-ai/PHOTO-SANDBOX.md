# Client photo concept test boundary

Ordinary production and Preview deployments are disabled by default. Local tests use the loopback image fixture, a disposable Supabase, and synthetic pixels only. They never call a paid model. The isolated Preview adapter is code only until a human authorizes and provisions the following:

1. Verify the deployment URL and exact isolated Supabase project using the parent client's test configuration. Never use the production app or database. Keep the existing separate client test entitlement and a confirmed synthetic client's email.
2. Apply only the isolated test SQL here after the isolated planner test schema, using the separate test database. Allowlist the single synthetic actor in the DB and via RENOVA_CLIENT_PHOTO_SANDBOX_USER_ID. Do not copy any customer data. The DB reserves one attempted generation per authenticated, allowlisted Premium client per UTC day, atomically. Failed requests after reservation still count.
3. Independently configure and confirm a standalone Vercel AI Gateway API key with a provider-side hard spend budget using Vercel's API key budgets. Do not reuse the app's key. Store it as a secret under RENOVA_CLIENT_PHOTO_SANDBOX_GATEWAY_KEY. An operator sets RENOVA_CLIENT_PHOTO_CAPPED_KEY_VERIFIED only after confirming the budget actually exists; the runtime does not inspect provider billing settings. No changes were made to provider accounts/keys by this draft.
4. Allowlist a single approved synthetic room image in RENOVA_CLIENT_PHOTO_SANDBOX_IMAGE_SHA256. This is the SHA-256 of exact server-normalized JPEG bytes, not original file bytes. Derive and verify it against the deployed browser/server transforms in isolated local testing. The server independently checks this hash before reserving quota or touching the provider. No real photos are permitted.
5. Check privacy and provider terms for even synthetic runs. Only then enable RENOVA_CLIENT_PHOTO_SANDBOX_READY with value true for that one Preview. Only same-origin requests with explicit photo review consent, a confirmed account, an isolated entitlement, the exact actor, exact approved pixels and a successful quota claim can reach the fixed HTTPS image-edits endpoint. Disable the Preview credentials after the test. Do not enable broader production access from this draft.

The provider receives only a sanitized image with a generic filename and a preset prompt, never monetary budget or catalog/location details. Prices come from the separate dated Osijek catalog; purchasing/availability and any whole-room budget remain unverified. No public image search takes user input. A concept is not a technical plan or clearance to proceed.

Primary provider references:
- https://vercel.com/ai-gateway/models/openai/gpt-image-2
- https://vercel.com/docs/ai-gateway/observability-and-spend/budgets
