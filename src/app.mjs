import { validateLead, STATUSES } from './domain.mjs';
const json = (data, status=200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
async function readJson(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return { error: json({error:'Use application/json'},415) };
  const reader = request.body?.getReader();
  if (!reader) return { error: json({error:'Missing body'},400) };
  const chunks=[]; let size=0;
  while (true) { const {value,done}=await reader.read(); if(done) break; size+=value.byteLength;
    if(size>16384) { await reader.cancel(); return { error:json({error:'Body too large'},413) }; } chunks.push(value); }
  const bytes = new Uint8Array(size); let offset=0;
  for(const c of chunks) { bytes.set(c,offset);offset+=c.length; }
  try { return { value:JSON.parse(new TextDecoder().decode(bytes)) }; } catch { return {error:json({error:'Invalid JSON'},400)}; }
}
function configured(key) { return typeof key==='string' && key.length>=24 && !key.startsWith('replace-'); }
export function createApp(store, mcpHandler) {
  return async (request,env,ctx) => {
    const url=new URL(request.url); const path=url.pathname;
    if(path==='/health' && request.method==='GET') return json({ok:true,project:'lead-desk-mcp',demo:true});
    const webhook=path==='/webhooks/leads';
    if(!webhook && path!=='/mcp' && !path.startsWith('/api/')) return json({error:'Not found'},404);
    const secret=webhook?env.WEBHOOK_SECRET:env.ADMIN_API_KEY;
    if(!configured(secret)) return json({error:'Service secret is not configured'},503);
    if(request.headers.get('Authorization')!==`Bearer ${secret}`) return json({error:'Unauthorized'},401);
    // Browser clients must be same-origin. API/MCP clients without Origin remain valid.
    if(request.headers.has('Origin') && request.headers.get('Origin')!==url.origin) return json({error:'Origin rejected'},403);
    try {
      if(path==='/mcp') return mcpHandler(request,env,ctx);
      if(webhook && request.method==='POST') {
        const body=await readJson(request); if(body.error) return body.error;
        let input; try { input=validateLead(body.value); } catch(e) { return json({error:e.message},400); }
        const r=await store.create(input); return json(r,r.duplicate?200:201);
      }
      if(path==='/api/leads' && request.method==='GET') {
        const status=url.searchParams.get('status');
        if(status && !STATUSES.includes(status)) return json({error:'Invalid status'},400);
        return json({leads:await store.list(status)});
      }
      if(path==='/api/summary' && request.method==='GET') return json(await store.summary());
      const match=path.match(/^\/api\/leads\/([a-zA-Z0-9-]+)\/status$/);
      if(match && request.method==='PATCH') {
        const body=await readJson(request);if(body.error) return body.error;
        if(!body.value || !STATUSES.includes(body.value.status)) return json({error:'Invalid status'},400);
        const lead=await store.setStatus(match[1],body.value.status);return lead?json({lead}):json({error:'Lead not found'},404);
      }
      return json({error:'Route or method not found'},404);
    } catch { return json({error:'Request failed'},500); }
  };
}
