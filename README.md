# Lead Desk MCP

A small portfolio exercise by Zakariya Luay: capture a property enquiry through a webhook, store it in Cloudflare D1 and let an MCP-compatible assistant inspect the pipeline or prepare an unsent follow-up.

Built as a new demo, not as a deployed client system or prior professional MCP/Cloudflare experience. Every sample contact is fictional. There is no KIRPA affiliation or branding.

## Features

- Validated JSON lead intake, a 16 KiB body limit and separate webhook/admin bearer credentials.
- D1 persistence with a unique event ID: retrying the same event returns the original lead.
- REST listing, pipeline counts and manual status changes.
- Official MCP SDK and Cloudflare Agents handler exposing `list_leads`, `pipeline_summary` and `draft_followup`.
- Read-only MCP tools. Follow-up drafts are transparent templates for human review; they are not LLM generated and are never sent.
- Tests for authentication, malformed/oversized payloads, retries, status changes and filtering.

```mermaid
flowchart TD
  A[Website enquiry] --> B[Authenticated Worker webhook]
  B --> C[(D1 leads)]
  D[MCP assistant] --> E[Authenticated read-only tools]
  E --> C
  E --> F[Unsent follow-up draft]
```

## Local setup

Requires Node.js 22.19+ or current Node.js 24 LTS.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run migrate:local
npm run dev
```

In PowerShell, use `Copy-Item .dev.vars.example .dev.vars`. Before starting, replace both example values in `.dev.vars` with different random secrets of at least 24 characters. Placeholder values deliberately return 503. Never commit secrets or customer records.

The Worker runs at `http://localhost:8787`. POST `examples/lead.json` to `/webhooks/leads` with `Content-Type: application/json` and `Authorization: Bearer <WEBHOOK_SECRET>`. Send it twice: first response 201, retry 200 with `duplicate: true`.

Use `Authorization: Bearer <ADMIN_API_KEY>` for:

| Endpoint | Purpose |
| --- | --- |
| GET /api/leads?status=new | Latest 100 matching leads |
| GET /api/summary | Counts across all leads |
| PATCH /api/leads/:id/status | JSON status: new, contacted or closed |
| POST /mcp | MCP Streamable HTTP endpoint |

`GET /health` is public and contains no customer data. Browser requests must be same-origin. Configure an MCP client that supports Streamable HTTP and an Authorization header using your local admin secret. Ask it to list new leads, count the pipeline and draft a follow-up for a lead ID. The assistant supplies model reasoning; the server executes tools without a paid model provider.

## Verify

```sh
npm test
npm run build
```

The build command bundles without deployment. With Wrangler running and local secrets also available as environment variables:

```sh
node scripts/smoke.mjs
```

The smoke script inserts synthetic records into the local database and exercises actual MCP discovery and tool calls. See [verification notes](docs/verification.md) for checks actually performed.

## Optional deployment

In your own authorised Cloudflare account, create `lead-desk-demo` with `wrangler d1 create`, replace the placeholder database ID in `wrangler.jsonc`, apply migrations using `--remote`, and set both credentials with `wrangler secret put`. Only then deploy. CI does not deploy.

This demo uses a shared bearer credential, not OAuth. Before handling real contacts or exposing it publicly, add identity/scopes, rate limits, audit trails, retention/deletion controls and appropriate privacy review. For custom domains configure explicit trusted MCP hosts/origins. Customer text is untrusted data, not instructions to an assistant.

## Deliberate limits

No OAuth, hosted dashboard, Pages deployment, WhatsApp/Bitrix24 integration or automatic messages. List pagination is future work. An identical event ID always returns the first stored payload; different IDs can represent separate enquiries for the same email. The demo does not rank people or make property/credit eligibility decisions.

## Interview walkthrough

Show an enquiry, deliver it twice, explain the unique constraint, inspect the pipeline with MCP and show an unsent draft. Explain the remaining deployment/authentication work honestly.

References: [Cloudflare MCP handler](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture).
