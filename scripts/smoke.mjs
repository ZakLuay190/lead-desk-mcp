import assert from 'node:assert/strict';
const base='http://localhost:8787';
const {ADMIN_API_KEY:admin,WEBHOOK_SECRET:webhook}=process.env;
assert.ok(admin&&webhook,'Set the two local secrets in your environment');
const headers={Authorization:`Bearer ${admin}`,'Content-Type':'application/json',Accept:'application/json, text/event-stream'};
async function rpc(method,params={}){
 const r=await fetch(`${base}/mcp`,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
 const text=await r.text();assert.equal(r.status,200,text);
 const messages=r.headers.get('content-type')?.includes('text/event-stream')
   ? text.split(/\r?\n\r?\n/).map(event=>event.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n')).filter(Boolean).map(JSON.parse)
   : [JSON.parse(text)];
 const data=messages.find(message=>message.id===1);assert.ok(data,text);assert.ok(!data.error,text);return data.result;
}
const eventId=`smoke-${Date.now()}`;
const input={eventId,name:'Demo Customer',email:'demo@example.com',area:'Business Bay',intent:'rent'};
for(let i=0;i<2;i++){
 const r=await fetch(`${base}/webhooks/leads`,{method:'POST',headers:{...headers,Authorization:`Bearer ${webhook}`},body:JSON.stringify(input)});
 assert.equal(r.status,i===0?201:200,await r.clone().text());
}
const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'demo-smoke',version:'1'}});assert.ok(init.serverInfo);
assert.equal((await rpc('tools/list')).tools.length,3);
const summary=await rpc('tools/call',{name:'pipeline_summary',arguments:{}});assert.match(summary.content[0].text,/new/);
const leads=JSON.parse((await rpc('tools/call',{name:'list_leads',arguments:{status:'new'}})).content[0].text);
const lead=leads.find(l=>l.eventId===eventId);assert.ok(lead);
const draft=JSON.parse((await rpc('tools/call',{name:'draft_followup',arguments:{leadId:lead.id}})).content[0].text);assert.equal(draft.sent,false);
console.log('PASS: D1 insert and retry; MCP initialize, discovery and all three tools.');
