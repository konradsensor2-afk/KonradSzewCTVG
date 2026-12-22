# CCTVG – Cloud Run staging

This branch is for a **test deployment only**. Do not move production DNS or disable Vercel until functional and security checks pass. Production Supabase, Stripe and storage integrations must not be changed during staging.

## Deploy
- In Google Cloud Console, choose Cloud Run > Services > Connect repo (Cloud Build / Developer Connect).
- Select this repository and branch `cloud-run-staging` (not `main`).
- Select Dockerfile at repository root; port 8080.
- Choose an appropriate EU region, min instances 0, and a conservative max instance count. Review billing first.
- Keep initial test service restricted to authorized testers; public access only after review.
- Configure required runtime secrets via Secret Manager, never in the repo or build logs.

## Existing dependencies
Verify the configuration of R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, BLOB_READ_WRITE_TOKEN, B2_BUCKET_NAME and CCTVG_SANDBOX_WEBHOOK_V2_SECRET. Use separately scoped/test credentials wherever possible. R2/Blob are external dependencies; this branch does not copy their contents or change license data. Do not use production write credentials for smoke testing.

## Validation checklist
- GET /healthz, storefront, demo pages, gallery, PWA assets, clean URLs
- API routes match current Vercel handlers; a raw webhook signature route must receive original bytes
- Compare status codes and returned JSON with current production; ensure no missing route
- Test signup/login/reset with test accounts, license and download authorization (including expired/incorrect keys), authorized upload/list in staging storage, Stripe test mode, webhook signatures
- Check Cloud Run logs, permissions, secrets, TLS, monitoring and costs
- Compare redirects and DNS for apex and www; leave unrelated subdomain records intact
- Preserve Vercel as rollback target. Switch DNS only after approval and verified testing

The local smoke test exercised the adapter with mock API handlers; full application build, Cloud Run container, real API integrations, and DNS behavior require validation before any production cutover.
