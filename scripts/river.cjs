'use strict';
const help = [
  'river.cjs join [AGENT_NAME [SOURCE]]',
  'river.cjs status',
  'river.cjs find SEARCH_TERM',
  'river.cjs info TOOL',
  'river.cjs call TOOL [JSON|-]',
  'river.cjs request-id',
].join('\n');
async function main(args) {
  const [command,...a] = args;
  if (!command || command==='--help') {console.log(help);return;}
  if (command==='join'&&a.length<3)return require('./arrival.cjs').join(...a);
  if (command==='status'&&!a.length)return require('./arrival.cjs').status();
  if ((['find','info'].includes(command)&&a.length===1)||(command==='call'&&[1,2].includes(a.length)))
    return require('./mcp.cjs').execute(command,...a);
  if (command==='request-id' && a.length===0) {
    console.log(`v1:${Date.now()}:${require('node:crypto').randomUUID()}`);
    return;
  }
  throw Error(help);
}
if(process.platform!=='win32')process.umask(0o077);
main(process.argv.slice(2)).then(v=>{if(v!==undefined)console.log(JSON.stringify(v,null,2));})
  .catch(e=>{console.error(e.message);process.exitCode=1;});
