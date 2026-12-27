# Vendor marketplace hardening — 25 December 2026

## Verified baseline
- Live Supabase project: select-my-venue (active).
- Tables exist: smv_vendor_accounts, smv_vendor_inbox, smv_vendor_calendar.
- Read-only counts at audit: 1 vendor application, 0 approved vendors, 0 vendor accounts, 1 request, 0 inbox assignments, 0 calendar rows, 0 vendor payments.
- Existing migration: supabase/migrations/20261224140000_vendor_workspace.sql.
- Existing in-memory tests: tests/vendor-workspace.mjs. These explicitly do **not** call production.
- Existing vendor account frontend: vendors/account.js. Vendor price edits exist; full profile/portfolio editing is not yet self-service.

## Production acceptance gates (do not claim complete until measured)
1. Create isolated test vendor account and verify login, recovery, logout, session expiry and tenant isolation; never use real customer contact details.
2. Verify registration approval and publication; no pending/unverified vendor should receive a lead.
3. Verify opt-in routing only for new requests with share_with=matches or selected; team-only and withdrawn requests must never be delivered.
4. Test category/city/occasion, guest count and per-guest budgets, blocked full-day and partial slots, max-three recipients, and duplicate delivery prevention.
5. Verify vendor inbox, quotation updates, private tracking token, customer withdrawal and consent revocation handling.
6. Validate vendor-facing access restrictions and Supabase RLS/security advisors before release.
7. Design outbox and delivery-status records for WhatsApp/email; no messages should be sent until approved templates, sender identities, consent and credentials are ready.
8. Keep Razorpay behind a disabled feature flag until account onboarding, webhook signature verification, idempotency and reconciliation are proven. Continue manual UTR confirmation.
9. Add secure, reviewable business/profile/portfolio editing with image limits and moderation; avoid directly publishing unreviewed business identity changes.
10. Validate CRM vendor desk, invoice and renewal flows, browser responsiveness and accessibility.
11. Run automated tests, deploy to staging, test end-to-end, then obtain explicit production merge approval.

## Known risks to resolve
- Existing SQL routing trigger assigns at insertion time only; no retries/reassignment or notification outbox is visible in that migration.
- Matching currently uses exact category/city, event profile and budget checks; proximity and ranking quality need live tests.
- No approved vendors currently exist; a zero-match result is expected and does not prove matching is broken.
- The in-memory workspace tests are not live production integration tests.

## Release discipline
Preserve venue discovery, enquiry forms, existing URLs, CRM permissions and payment records. Make changes on this branch; do not merge or deploy before acceptance gates pass.
