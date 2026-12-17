import { mkdir,writeFile,rename,rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Queue,Worker } from 'bullmq';
import { pool,transaction } from './db';
import { redisAddress } from './queue';

const connection={...redisAddress,maxRetriesPerRequest:null};
const queue=new Queue('erp-outbox',{connection:{...redisAddress,maxRetriesPerRequest:1,commandTimeout:2000}});
const worker=new Worker('erp-outbox',async job=>{
  if(job.name!=='order-released' || !Number.isInteger(job.data.order)) throw new Error('Unsupported notification');
  await mkdir('.data/mail',{recursive:true});
  const target='.data/mail/'+job.id+'.json';
  const staging=target+'.'+randomUUID()+'.tmp';
  try {
    await writeFile(staging,JSON.stringify({provider:'local-mail',type:job.name,...job.data},null,2),{flag:'wx'});
    await rename(staging,target);
  } finally {
    await rm(staging,{force:true});
  }
  console.log(JSON.stringify({event:'job_completed',id:job.id,type:job.name}));
},{connection,concurrency:2});
worker.on('failed',(job,error)=>console.error(JSON.stringify({event:'job_failed',id:job?.id,attempt:job?.attemptsMade,error:error.name})));
worker.on('error',error=>console.error(JSON.stringify({event:'worker_error',error:error.name})));
queue.on('error',error=>console.error(JSON.stringify({event:'outbox_error',error:error.name})));
let current:Promise<void>|undefined;
async function flush() {
  await transaction(async db=>{
    const rows=(await db.query('SELECT id,kind,payload FROM outbox WHERE published_at IS NULL ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED')).rows;
    for(const row of rows) {
      await queue.add(row.kind,row.payload,{jobId:'event-'+row.id,attempts:4,backoff:{type:'exponential',delay:1000}});
      await db.query('UPDATE outbox SET published_at=now() WHERE id=$1',[row.id]);
    }
  });
}
const timer=setInterval(()=>{
  current ??= flush().catch(error=>console.error(JSON.stringify({event:'outbox_retry',error:error.name}))).finally(()=>{current=undefined;});
},1000);
async function stop() {
  clearInterval(timer);
  await current;
  await worker.close();
  await queue.close();
  await pool.end();
}
process.once('SIGTERM',stop);
process.once('SIGINT',stop);
