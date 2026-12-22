# Verification notes

Checked locally on Windows on 22 December 2026.

- Node.js v24.22.1 was used for the Cloudflare CLI and integration smoke check. The system Node.js v22.15.0 is too old for the pinned Wrangler release; use Node.js >=22.19.
- `npm test`: all 17 behaviour tests passed. These cover JSON validation, separate authentication boundaries, body limits, retry deduplication, status updates, filtering and unsent templates.
- Worker dry-run build completed successfully, without publishing to Cloudflare.
- D1 migration applied successfully to the local database. No remote database was created or modified.
- `node scripts/smoke.mjs` passed against the actual Wrangler local Worker: D1 webhook creation, retry acknowledgement, MCP initialization, tool discovery and all three tool calls.
- The smoke client accepts both JSON and SSE responses, as required for the supported Streamable HTTP flow.
- Test contacts use example.com addresses. `.dev.vars`, node_modules, the local D1 database and build output are excluded from Git.

Not verified or implemented: public Cloudflare deployment, OAuth, paid-model generation, real CRM connections and real customer data. Do not present this learning demo as past client work.
