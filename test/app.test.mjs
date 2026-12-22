import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';
import { MemoryStore, draftFollowup } from '../src/domain.mjs';
const env={ADMIN_API_KEY:'admin-demo-secret-at-least-24-characters',WEBHOOK_SECRET:'webhook-demo-secret-at-least-24-characters'};
const sample={eventId:'event-001',name:'Sample Customer',email:'CLIENT@example.com',area:'Business Bay',intent:'rent'};
function setup(){
 const store=new MemoryStore();const app=createApp(store,async()=>Response.json({mcp:true}));
 const req=(path,method='GET',body,token=env.ADMIN_API_KEY,headers={})=>app(new Request(`http://localhost${path}`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})}),env,{});
 return {store,req};
}
test('create, normalize, retry same event and list one durable logical lead',async()=>{
 const {req}=setup();const first=await req('/webhooks/leads','POST',sample,env.WEBHOOK_SECRET);assert.equal(first.status,201);
 const lead=(await first.json()).lead;assert.equal(lead.email,'client@example.com');
 const retry=await req('/webhooks/leads','POST',sample,env.WEBHOOK_SECRET);assert.equal(retry.status,200);assert.equal((await retry.json()).lead.id,lead.id);
 assert.equal((await (await req('/api/leads')).json()).leads.length,1);
});
test('distinct event IDs intentionally remain separate enquiries',async()=>{
 const {req}=setup();for(const eventId of ['a','b']) await req('/webhooks/leads','POST',{...sample,eventId},env.WEBHOOK_SECRET);
 assert.equal((await (await req('/api/summary')).json()).new,2);
});
test('admin token cannot authenticate a webhook',async()=>{assert.equal((await setup().req('/webhooks/leads','POST',sample)).status,401);});
test('webhook token cannot read contacts',async()=>{assert.equal((await setup().req('/api/leads','GET',undefined,env.WEBHOOK_SECRET)).status,401);});
test('placeholder secrets fail closed',async()=>{
 const app=createApp(new MemoryStore(),()=>{});assert.equal((await app(new Request('http://localhost/api/leads'),{ADMIN_API_KEY:'replace-with-admin-secret'},{})).status,503);
});
test('health does not disclose stored contacts or configuration',async()=>{assert.deepEqual(await (await setup().req('/health')).json(),{ok:true,project:'lead-desk-mcp',demo:true});});
test('cross-origin browser request is rejected',async()=>{assert.equal((await setup().req('/api/leads','GET',undefined,env.ADMIN_API_KEY,{Origin:'https://untrusted.example'})).status,403);});
for(const [label,value] of [['email',{...sample,email:'bad'}],['intent',{...sample,intent:'invest'}],['unknown property',{...sample,admin:true}],['non-object',null],['control characters',{...sample,name:'A\nB'}]]){
 test(`invalid ${label} is rejected without writing data`,async()=>{const {req,store}=setup();assert.equal((await req('/webhooks/leads','POST',value,env.WEBHOOK_SECRET)).status,400);assert.equal(store.rows.length,0);});
}
test('malformed JSON and wrong content type produce distinct errors',async()=>{
 const {req}=setup();assert.equal((await req('/webhooks/leads','POST','{',env.WEBHOOK_SECRET)).status,400);
 assert.equal((await req('/webhooks/leads','POST',sample,env.WEBHOOK_SECRET,{'Content-Type':'text/plain'})).status,415);
});
test('oversized payload is rejected',async()=>{assert.equal((await setup().req('/webhooks/leads','POST','x'.repeat(17000),env.WEBHOOK_SECRET)).status,413);});
test('status changes update filtered results and summary',async()=>{
 const {req}=setup();const {lead}=await (await req('/webhooks/leads','POST',sample,env.WEBHOOK_SECRET)).json();
 assert.equal((await req(`/api/leads/${lead.id}/status`,'PATCH',{status:'contacted'})).status,200);
 assert.equal((await (await req('/api/leads?status=new')).json()).leads.length,0);
 assert.deepEqual(await (await req('/api/summary')).json(),{new:0,contacted:1,closed:0});
 assert.equal((await req('/api/leads?status=bad')).status,400);
 assert.equal((await req(`/api/leads/${lead.id}/status`,'PATCH',{status:'bad'})).status,400);
 assert.equal((await req('/api/leads/missing/status','PATCH',{status:'new'})).status,404);
});
test('follow-up is an unsent template without claims of availability or returns',()=>{
 const draft=draftFollowup(sample);assert.match(draft,/renting in Business Bay/);assert.match(draft,/human review/);
});
test('MCP route uses the same authenticated admin boundary',async()=>{
 const {req}=setup();assert.deepEqual(await (await req('/mcp','POST',{})).json(),{mcp:true});assert.equal((await req('/mcp','POST',{},'wrong')).status,401);
});
