import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { mkdir,writeFile } from 'node:fs/promises';
import { pool,transaction } from '../api/db';
import { diagnostics } from '../api/diagnostics';
import { Client } from 'pg';

async function main() {
  for(const url of ['http://127.0.0.1:3000','http://127.0.0.1:4000/ready','http://127.0.0.1:4000/api/docs/','http://127.0.0.1:8000/health','http://127.0.0.1:8000/docs']) {
    const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
    assert.ok(response.ok,url);
    console.log(response.status,url);
  }
  const year=new Date().getFullYear();
  const response=await fetch('http://127.0.0.1:8000/v1/reports/consolidated?scope=1&start='+year+'-01-01&end='+year+'-12-31',{
    headers:{'x-reporting-key':process.env.REPORTING_KEY ?? process.env.JWT_SECRET ?? ''},signal:AbortSignal.timeout(5000)
  });
  assert.ok(response.ok);
  const report=await response.json();
  assert.ok(report.data.finance.length>0);
  const reader=new Client({connectionString:process.env.REPORTING_DATABASE_URL,connectionTimeoutMillis:3000});
  await reader.connect();
  try {
    await assert.rejects(reader.query('SELECT id FROM users LIMIT 1'),{code:'42501'});
    await assert.rejects(reader.query('UPDATE orders SET state=state WHERE false'),{code:'42501'});
  } finally {
    await reader.end();
  }
  console.log('Reporting returned persisted data and its database role rejects user reads and order writes');
  await mkdir('evidence/06_fastapi_business_reporting',{recursive:true});
  await writeFile('evidence/06_fastapi_business_reporting/consolidated.json',JSON.stringify(report,null,2));
  const findings=await transaction(db=>diagnostics(db,1));
  assert.ok(Object.values(findings).every(count=>count==='0'),JSON.stringify(findings));
  await mkdir('evidence/15_incident_simulation',{recursive:true});
  await writeFile('evidence/15_incident_simulation/persisted-invariants.json',JSON.stringify(findings,null,2));
  const files=await readdir('.data/mail');
  assert.ok(files.some(file=>file.startsWith('event-')));
  await mkdir('evidence/08_integrations',{recursive:true});
  const mail=await readFile('.data/mail/'+files[0],'utf8');
  await writeFile('evidence/08_integrations/local-mail.json',mail);
  console.log('PostgreSQL analytics returned observed rows. Persisted reconciliation was clean. Local mail output exists.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>pool.end());
