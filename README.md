# Ziggfield

Next.js App Router foundation for an AI media studio.

Copy `.env.example` to `.env.local` and supply the server-side credentials.
Set `MONGODB_URI` to a MongoDB connection string including the database name.
`R2_PUBLIC_URL` must be the public base URL for the configured bucket; the
upload helper does not make a private bucket public. Never put secrets in
`.env.example`, commit local environment files, or expose these helpers to the
client. Git ignore rules do not remove files already tracked by Git.

The fal wrapper currently allows only `fal-ai/flux-2-pro` at 1024x1024,
with one text-to-image output and no image inputs or other configurable
provider parameters. Its server-owned price is $0.03 per request, based on
[fal's published pricing](https://fal.ai/models/fal-ai/flux-2-pro/api)
reviewed on 2026-12-31. All other models and resolutions are rejected.
Review pricing before deployment and regularly thereafter. Supporting another
configuration requires both a verified price and a matching restricted request
adapter; do not accept prices or unrestricted provider inputs from callers.

`MAX_COST_PER_REQUEST` is a positive USD amount. Requests are rejected when
their estimated cost plus 20% exceeds the cap. This is a pre-flight estimate,
not a provider-enforced billing limit: provider price changes or billing
behavior can cause actual charges to differ. Configure provider-side spending
limits and monitoring as well. The fal SDK may retry a submission after a
transient error; an uncertain outcome can result in additional billed work.
Add authentication, authorization, and rate limits before exposing generation
or uploads to users.

Run `npm run build` to build the app. With Node.js 24, run the
focused checks with `node --experimental-strip-types --conditions=react-server
--test tests\fal.test.mjs`.
