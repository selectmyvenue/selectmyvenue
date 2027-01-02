# SMV vendor integrations

## Quick registration

Apply `quick-start.sql` before releasing the new vendor edge function. Deploy the CRM review controls before enabling the new application UI. Both the function and the migration preserve old sign-in and review paths. The passwordless sign-in number is set only after a fresh WhatsApp challenge. Login and contact verification use separate proofs and share the daily OTP cap. Existing username accounts stay separate. If the cap is reached, use the previous credentials or wait until midnight IST for a new code.

At review, `launch_plan` is a consented request on a pending Free listing. The combined review requires both confirmations and a current revision. It publishes Free and transfers the requested upgrade to `next_plan` atomically. For regular paid applications it only unlocks payment. Keep the address editor and plan review controls available for corrections. An incoming reference alone never changes the paid entitlement.

The optional writing assistant accepts only catalogue labels. It excludes private details and uses a local starter if the provider is unavailable. The photo suggestion runs locally. AI cannot approve a listing, confirm payment or send a reply.


This release prepares optional services. All new delivery limits and switches default to off. No provider account, live transaction, outbound delivery or database change is created by merging this code. The current flow uses the vendor dashboard and the existing Axis UPI settings. An SMV admin matches a submitted reference against the bank and confirms the full amount in Vendor Desk → Plan requests.

## Deployment order

1. Start with an isolated staging project with the existing SMV vendor schema. Use synthetic accounts, controlled recipients, and test credentials only. Keep production secrets out of source, HTML, browser storage, logs, support tickets and chat.
2. Run `node tests/vendor-workspace.mjs`. The provider fixtures replace network I/O. On Linux with a local non-root PostgreSQL installation, a temporary private cluster also checks the scripts with stubbed cron and HTTP. Check the output for PASS or SKIP. Never run any test fixture SQL on an application database.
3. For notifications or verification, enable pg_cron and pg_net, set the correct project host in `schema.sql` before executing it (the checked-in destination is SMV production). Install once in a transaction as a database administrator. Next install `message-limits.sql` once to enforce the approved WhatsApp limits. This adds the private verification state, scheduler and service-only worker. For payments, install `razorpay.sql` once in its own transaction. These scripts are separate from automatic migrations. Never run them against production as a test.
4. Deploy the full `smv-vendors` Edge Function from the repo with its imports, retaining the existing per-action authentication and gateway JWT setting. Confirm the public endpoints accept the anonymous client key, the dashboard requires a session, staff actions require an active admin, and unsigned provider callbacks fail. Use the same project for frontend test configuration and backend. Keep the four switches off and recheck UPI, manual verification and registration first.
5. Put credentials in Supabase Edge Function secrets only. Check provider controls and charges with the owner. Enable the relevant switch only after staging passes and sender approvals are complete. Verify the service indicators in Master CRM → Event vendors and contact status in Applications → Open. Indicators report configuration and cannot guarantee delivery.
6. Roll out one service at a time. An authorised end-to-end test with owner-controlled recipients and a reconciled payment is required before advertising any live integration.

## Contacts and alerts

| Switch | Server-side configuration | What changes |
| --- | --- | --- |
| `SMV_VENDOR_SMS=on` | Select `SMV_VENDOR_SMS_PROVIDER=msg91` with `MSG91_WIDGET_ID` and `MSG91_AUTH_KEY` for the MSG91 SMS OTP Widget. Match the returned identifier with the requested Indian mobile after server-side token verification. Alternatively select `SMV_VENDOR_SMS_PROVIDER=twilio` and set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`. Test registration, retries, failures, rate limits and number changes. | Verify at vendor registration and before submitting a different business number. Existing vendors can verify in Notifications. A new number requires fresh WhatsApp consent on approval. Customer enquiries and vendor login are unchanged. |
| `SMV_VENDOR_EMAIL=on` | Resend verified sender and domain. Set `RESEND_API_KEY`, `SMV_ALERT_FROM`, and a unique random `SMV_EMAIL_OTP_SECRET` of at least 32 characters. | Vendor saves an opted-in email, requests a code, then verifies it. Address changes clear verification. |
| `SMV_VENDOR_WHATSAPP=on` | The SMV project recognises only the configured production sender and token. Set `SMV_VENDOR_WHATSAPP=off` as an emergency stop. Elsewhere use an explicit on switch, test credentials, and `SMV_VENDOR_ALERT_TEMPLATE=smv_vendor_new_quote_v1`. | Alerts go to an opted-in vendor with a verified phone. Do not reuse an internal staff or assignment template. Changing shared sender secrets may affect existing automations. |

The two rows in `smv_vendor_message_limits` control OTP and enquiry delivery independently. The database administrator sets each approved `daily_cap` from 0 (disabled) to 20. No user or vendor can raise it. Count provider attempts, including retries, in India time. Requests beyond the cap remain visible in the inbox. The schedule does not replay held notifications. A vendor may explicitly request a WhatsApp verification code on their registered number, registration or a new number when mandatory SMS is off. WhatsApp proof cannot satisfy a mandatory SMS challenge. No code is sent until the vendor requests one.

Use the approved en_US authentication template `smv_vendor_contact_code_v1` with Copy Code and a 10 minute expiry. A separate en_US utility template `smv_vendor_new_quote_v1` must match the following text and fixed button. Production checks approval before sending. Review each new deployment in Vendor Desk.

> You have a new enquiry in your Select My Venue vendor inbox. Sign in to view the request and check availability. You can turn off these alerts in Notifications.

Use a fixed URL button labelled **Open inbox** pointing to https://selectmyvenue.com/vendor-account.html . No customer data, access links or codes belong in an enquiry alert.

The scheduler checks new requests once per minute. The worker consumes one-time tickets, rechecks the vendor, consent, request age, sharing and inbox stage, and leaves old held alerts untouched. Inspect `smv_vendor_notification_outbox` by state and check provider logs for accepted messages. Sent indicates provider acceptance. Reconcile ambiguous sends with the provider before retrying. Disable the channel switch to stop sending and inspect queued work before re-enabling it. Do not bulk replay held records. If suspending all messaging for maintenance, pause the cron job `smv-vendor-enquiry-alerts` as well. Disabling SMS removes mandatory registration verification. WhatsApp verification and alerts have independent caps.

## Razorpay hosted checkout

Keep this feature off until a merchant account exists. Complete the business review before opening a checkout. Reconcile any outstanding direct UPI payments before cutover. A submitted manual reference stays with bank review.

- Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and an independent `RAZORPAY_WEBHOOK_SECRET`. Use a dedicated webhook for `payment_link.paid`, `payment_link.expired` and `payment_link.cancelled` at `https://<project-ref>.supabase.co/functions/v1/smv-vendors?action=razorpay-webhook`.
- Staging uses `SMV_RAZORPAY_LIVE=test`, `SMV_RAZORPAY_TEST_PROJECT` set to the exact staging project ref, and a test key. The SMV production project refuses this mode. Never load live credentials into a test project.
- Test a new listing, an upgrade and a renewal. Test bad signatures, duplicate events, partial payments, failed captures, refunds before capture verification, cancellation, link expiry, and late payments. Confirm an active term extends only once. Keep the launch switch off until these checks and the settlement review pass.
- To enable hosted payment links, set `SMV_RAZORPAY_LIVE=on` with live credentials. A signed event and a fresh provider check must match the stored link, order, INR amount and captured payment. A browser return cannot activate a plan. The business review and plan price remain controlled by SMV.
- To stop opening new links while processing existing events, set `SMV_RAZORPAY_LIVE=drain` and retain the keys. Keep this mode until there are no unresolved links. Confirm expiry and retry missing signed events in the provider console. Never accept a second payment to resolve missing status. Reconcile exceptions in Vendor Desk against `smv_vendor_gateway`. Refunds or disputes after activation require manual review. Keep drain mode for receipt visibility. Removing the switch and secrets disables callbacks and hides gateway history without deleting records.

