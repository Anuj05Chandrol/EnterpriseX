import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root='evidence/17_final_submission';
mkdirSync(root,{recursive:true});
const node=process.execPath;
const python=resolve('.venv/Scripts/python.exe');
const envFlag='--env-file=.env.local';
const checks=[
  ['TypeScript','11_local_ci_cd',node,['node_modules/typescript/bin/tsc','--noEmit']],
  ['Compose configuration','09_docker_infrastructure','docker',['compose','--env-file','.env.local','-f','docker-compose.yml','-f','docker-compose.app.yml','config','--quiet']],
  ['Migrations','03_database_design',node,[envFlag,'--import','tsx','api/migrate.ts']],
  ['PostgreSQL workflow tests','07_cross_module_workflow',node,[envFlag,'--import','tsx','--test','--test-reporter=spec','tests/workflows.test.ts'],'node'],
  ['Python finance tests','05_python_finance_processing',python,['-m','pytest','-q','finance'],'pytest'],
  ['Next.js build','11_local_ci_cd',node,['node_modules/next/dist/bin/next','build']],
  ['Playwright browser tests','12_end_to_end_testing',node,[envFlag,'node_modules/@playwright/test/cli.js','test','--reporter=line'],'playwright'],
  ['Finance benchmark','06_fastapi_business_reporting',python,['-m','finance.benchmark']],
  ['Notification recovery tests','08_integrations',node,[envFlag,'--import','tsx','--test','--test-reporter=spec','scripts/job-recovery.ts'],'node'],
  ['Live service verification','14_local_deployment',node,[envFlag,'--import','tsx','scripts/live-check.ts']]
];
const outputs=[];
for(const [name,dir,command,args,runner] of checks) {
  console.log(name);
  const result=spawnSync(command,args,{encoding:'utf8',timeout:180000,env:{...process.env,FORCE_COLOR:'0',PYTHONIOENCODING:'utf-8'}});
  const output=(result.stdout ?? '')+(result.stderr ?? '')+(result.error?.message ?? '');
  const folder='evidence/'+dir;
  mkdirSync(folder,{recursive:true});
  const log=folder+'/'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.log';
  writeFileSync(log,output);
  const status=result.status===0?'passed':result.error?.code==='ENOENT'?'blocked':'failed';
  const count=(pattern)=>Number(output.match(pattern)?.[1] ?? 0);
  const tests=runner==='node'?{passed:count(/(?:ℹ|i) pass (\d+)/),failed:count(/(?:ℹ|i) fail (\d+)/)}:
    runner?{passed:count(/(\d+) passed/),failed:count(/(\d+) failed/)}:undefined;
  outputs.push({name,status,exitCode:result.status,tests,log});
  console.log('  '+status);
}
const totals=outputs.reduce((total,check)=>({
  passed:total.passed+(check.tests?.passed ?? 0),failed:total.failed+(check.tests?.failed ?? 0)
}),{passed:0,failed:0});
const report={generatedAt:new Date().toISOString(),totals,checks:outputs};
writeFileSync(root+'/master_test_report.json',JSON.stringify(report,null,2)+'\n');
const rows=outputs.map(check=>'<tr><td>'+check.name+'</td><td>'+check.status+'</td><td><a href="../../'+check.log+'">Log</a></td></tr>').join('');
writeFileSync(root+'/master_test_report.html','<!doctype html><html lang="en"><meta charset="utf-8"><title>EnterpriseX verification</title><style>body{font:16px system-ui;margin:3rem auto;max-width:60rem}td,th{padding:.6rem 1rem;text-align:left;border-bottom:1px solid #ddd}</style><h1>EnterpriseX verification</h1><p>'+report.generatedAt+' · '+totals.passed+' tests passed · '+totals.failed+' tests failed</p><table><tr><th>Check</th><th>Outcome</th><th>Evidence</th></tr>'+rows+'</table></html>');
if(outputs.some(check=>check.status!=='passed')) process.exitCode=1;
