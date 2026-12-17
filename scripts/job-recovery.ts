import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { pool } from '../api/db';
import { Queue } from 'bullmq';
import { redisAddress } from '../api/queue';

test('A failed local notification retries after correction and creates one mail fixture',async()=>{
  const api='http://127.0.0.1:4000/api/v1';
  const queue=new Queue('erp-outbox',{connection:redisAddress});
  queue.on('error',()=>undefined);
  async function eventually(status:string,id:string) {
    for(let i=0;i<35;i++) {
      const job=await queue.getJob(id);
      if(job && await job.getState()===status) return job;
      await delay(250);
    }
    throw new Error('Job did not reach '+status);
  }
  try {
    const create=(await pool.query(`INSERT INTO outbox(scope,kind,payload,published_at)
      SELECT 1,'order-released',jsonb_build_object('order',id,'kind',kind),now()
      FROM orders WHERE scope=1 AND state IN ('open','fulfilled') ORDER BY id DESC LIMIT 1 RETURNING id,payload`)).rows[0];
    assert.ok(create,'Run the workflow test before notification recovery verification');
    const jobId='event-'+create.id;
    await queue.add('order-released',{order:'invalid-synthetic-payload'},{jobId,attempts:2,backoff:{type:'exponential',delay:100}});
    const failed=await eventually('failed',jobId);
    const attempts=failed.attemptsMade;
    assert.equal(attempts,2);
    const login=await fetch(api+'/auth/login',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'admin@example.test',password:process.env.SEED_PASSWORD})
    });
    assert.equal(login.status,200);
    const token=(await login.json()).accessToken;
    const headers={authorization:'Bearer '+token};
    const status=await fetch(api+'/integrations/jobs/'+create.id,{headers});
    assert.equal(status.status,200);
    assert.equal((await status.json()).state,'failed');
    await failed.updateData(create.payload);
    const retry=await fetch(api+'/integrations/jobs/'+create.id+'/retry',{method:'POST',headers});
    assert.equal(retry.status,200);
    await eventually('completed',jobId);
    const payload=JSON.parse(await readFile('.data/mail/'+jobId+'.json','utf8'));
    assert.equal(payload.order,create.payload.order);
    await mkdir('evidence/08_integrations',{recursive:true});
    await writeFile('evidence/08_integrations/local-mail.json',JSON.stringify(payload,null,2));
    await writeFile('evidence/08_integrations/job-recovery.json',JSON.stringify({jobId,attempts,previousState:'failed',verifiedState:'completed'},null,2));
  } finally {
    await queue.close();
    await pool.end();
  }
});
