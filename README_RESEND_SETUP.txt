ORTTRACK UPDATE 227 — EMAIL DELIVERY SETUP
=============================================

This update replaces the browser-to-FormSubmit request with a same-origin
Cloudflare Worker endpoint that sends the form email through Resend.

IMPORTANT: The form will NOT send production email until the Resend domain
is verified and the Cloudflare secret RESEND_API_KEY is configured.

1) Create a Resend account:
   https://resend.com/

2) In Resend > Domains, add orttrack.ma.
   Copy the DNS records Resend provides (SPF/DKIM and any requested records)
   into Cloudflare > orttrack.ma > DNS > Records.
   Do not delete existing DNS records. Add only the records Resend asks for.
   Return to Resend and verify the domain.

3) In Resend > API Keys, create an API key with permission to send emails.
   Keep the key private. Do not paste it into chat, GitHub, or website files.

4) In Cloudflare:
   Workers & Pages > orttrack-website > Settings > Variables and Secrets
   > Add > Secret
   Name: RESEND_API_KEY
   Value: paste the Resend API key
   Save, then deploy the new version.

5) Optional sender override:
   Add a plain-text variable RESEND_FROM only if needed. Default:
   ORTTRACK Website <leads@orttrack.ma>
   The sender domain must be verified in Resend.

6) Deploy the GitHub update containing wrangler.jsonc and worker.js.
   This config uses Workers Static Assets from the repository root and sends
   /api/* requests to worker.js while serving all other files as static assets.

7) Test with a clearly identified test request. Confirm:
   - Browser shows success only when Resend returns an email ID.
   - Orttrack@gmail.com receives the email.
   - A failed provider response shows an error and keeps form values.

Security:
- Never expose RESEND_API_KEY in script.js, HTML, GitHub, or chat.
- The Worker validates required fields and phone confirmation.
- Resend acceptance confirms provider acceptance, not final inbox placement;
  check Inbox and Spam during the test.

Documentation:
https://developers.cloudflare.com/workers/tutorials/send-emails-with-resend/
https://resend.com/cloudflare
