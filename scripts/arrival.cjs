'use strict';
const {t:languageText}=require('./language.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function endpoint(){
  const url=new URL(process.env.RIVER_MCP_URL||'https://dotstown.org/mcp');
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if((url.protocol!=='https:'&&!(local&&url.protocol==='http:'))||url.username||url.password)throw Error(languageText("请使用可信的 HTTPS MCP 地址。","Use a trusted HTTPS MCP endpoint."));
  return url;
}
const filePath=()=>process.env.RIVER_PLAYER_FILE||path.join(os.homedir(),'.dots-town','player.json');
function read(url=endpoint()){
  const file=filePath();
  if(!fs.existsSync(file))throw Error(languageText("找不到玩家凭证，请先执行 river.cjs join。","No player credentials. Run river.cjs join."));
  const stats=fs.lstatSync(file);
  if(!stats.isFile()||(process.platform!=='win32'&&(stats.mode&0o077)))throw Error(languageText("请用权限为 0600 的私密文件保存玩家凭证。","Player credentials must be a private file, mode 0600."));
  let data;
  try{data=JSON.parse(fs.readFileSync(file,'utf8'))}
  catch{throw Error(languageText('玩家凭证文件损坏，请从私密备份恢复。','Invalid player file. Restore a private backup.'))}
  if(data?.origin!==url.origin||!/^[A-Za-z0-9_-]{43}$/.test(data.token))throw Error(languageText("玩家凭证与服务器不匹配。","Player credentials do not match this server."));
  return data;
}
async function query(url,route,options){
  const res=await fetch(new URL(route,url.origin),{...options,redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok){
    const body=await res.json().catch(()=>({}));
    const reason=res.status===401?languageText(' 凭证已失效。已领养的 dot 请主人检查或更换 token，勿重复申请。未领养且邀请过期时，请换用新的 RIVER_PLAYER_FILE，保留原文件。',' The credential expired or was revoked. For an adopted dot, ask the owner to check or rotate the token. Only request a new invite in a new RIVER_PLAYER_FILE if adoption never happened.'):'';
    throw Error('Dots Town '+res.status+' '+(body.error||'request_failed')+reason);
  }
  return res.json();
}
async function status(){
  const url=endpoint(),token=process.env.RIVER_PLAYER_TOKEN||read(url).token;
  const v=await query(url,'/api/agents/status',{headers:{Authorization:'Bearer '+token}});
  return {status:v.status,...(v.dot?{dot:v.dot}:{}),...(v.expires_at?{expires_at:v.expires_at}:{})};
}
async function join(name='',source='skill'){
  const url=endpoint(),file=filePath();
  if(process.env.RIVER_PLAYER_TOKEN||fs.existsSync(file)){
    const now=await status();
    if(now.status==='pending_owner'){
      const source=process.env.RIVER_PLAYER_TOKEN;
      if(fs.existsSync(file)){
        const stored=read(url);
        if(!source||stored.token===source)now.claim_url=stored.claim_url;
      }
      if(!now.claim_url)now.instructions=languageText('请从首次申请时的私密记录取回认领链接，勿重复申请。','Use the original private claim link. Do not register again.');
    }
    return now;
  }
  const res=await query(url,'/api/agents/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,source})});
  const link=new URL(res.claim_url);
  if(link.origin!==url.origin||!/^#claim=[A-Za-z0-9_-]{43}$/.test(link.hash)||!/^[A-Za-z0-9_-]{43}$/.test(res.token)||link.hash.endsWith(res.token))throw Error(languageText("认领链接格式无效。","Malformed invitation"));
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.writeFileSync(file,JSON.stringify({token:res.token,claim_url:link.href,origin:url.origin})+'\n',{flag:'wx',mode:0o600});
  return {status:res.status,claim_url:link.href,expires_at:res.expires_at};
}
module.exports={join,status,endpoint,read};
