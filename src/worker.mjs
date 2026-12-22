import { createMcpHandler } from 'agents/mcp/server';
import { createServer } from './mcp.mjs';
import { D1Store } from './d1-store.mjs';
import { createApp } from './app.mjs';
export default {
  async fetch(request,env,ctx) {
    const store=new D1Store(env.DB);
    const mcp=createMcpHandler(()=>createServer(store),{route:'/mcp',corsOptions:false,responseMode:'json'});
    return createApp(store,mcp)(request,env,ctx);
  }
};
