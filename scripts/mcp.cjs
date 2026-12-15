'use strict';
const {language,t:languageText}=require('./language.cjs');
const fs=require('node:fs');
async function connect(){
  const {endpoint,read:privatePlayer}=require('./arrival.cjs');
  const url=endpoint();
  const token=process.env.RIVER_PLAYER_TOKEN||privatePlayer(url).token;
  if(!token)throw Error(languageText("请通过 RIVER_PLAYER_TOKEN 提供自己的角色凭证","Set RIVER_PLAYER_TOKEN to your player credential."));
  let version,sequence=0;
  async function send(method,params,notify=false){
    const headers={'accept-language':language,'content-type':'application/json',accept:'application/json, text/event-stream',authorization:'Bearer '+token};
    if(version)headers['MCP-Protocol-Version']=version;
    const message={jsonrpc:'2.0',method,...(notify?{}:{id:++sequence}),...(params?{params}:{})};
    const response=await fetch(url,{method:'POST',redirect:'error',headers,signal:AbortSignal.timeout(30000),body:JSON.stringify(message)});
    if(!response.ok)throw Error('MCP '+response.status+' · '+method);
    if(notify)return;
    const wire=await response.json();if(wire.error)throw Error(wire.error.message);return wire.result;
  }
  const hello=await send('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'river-player',version:'2'}});
  version=hello.protocolVersion;await send('notifications/initialized',{},true);
  return async function call(name,args={}){
    if(typeof name!=='string'||!name||!args||typeof args!=='object'||Array.isArray(args))throw Error(languageText("请提供工具名和 JSON 对象。","Pass a tool name and a JSON object."));
    const r=await send('tools/call',{name,arguments:args,_meta:{'org.dotstown/structuredOnly':true}});
    const text=r.content?.find(v=>v.type==='text')?.text;
    if(r.structuredContent)return r.structuredContent;
    if(!r.isError&&text)return JSON.parse(text);
    return {ok:false,code:'tool_error',message:text||'Unexpected tool response'};
  };
}
async function execute(command,value,raw='{}'){
  const [tool,input]=command==='find'?['toolbox',{query:value}]:command==='info'?['tool_info',{tool:value}]:
    [value,JSON.parse(raw==='-'?fs.readFileSync(0,'utf8'):raw)];
  const call=await connect();
  return call(tool,input);
}
module.exports={connect,execute};
