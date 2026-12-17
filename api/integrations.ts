import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { Router } from 'express';
import { z } from 'zod';
import { allow } from './auth';
import { pool,transaction } from './db';
import { requireThat } from './errors';
import { post } from './workflow';
import { readyQueue } from './queue';

export const integrations=Router();
const base='.data/documents/';
const documentId=z.coerce.number().int().positive();
integrations.get('/jobs/:id',async(req,res)=>{
  const user=res.locals.user;
  allow(user);
  const id=documentId.parse(req.params.id);
  const record=(await pool.query('SELECT id,kind,published_at FROM outbox WHERE id=$1 AND scope=$2',[id,user.scope])).rows[0];
  requireThat(record,'Notification not found',404);
  const job=await (await readyQueue()).getJob('event-'+id);
  res.json({id,kind:record.kind,state:job?await job.getState():record.published_at?'unavailable':'pending',attempts:job?.attemptsMade ?? 0});
});
integrations.post('/jobs/:id/retry',async(req,res)=>{
  const user=res.locals.user;
  allow(user);
  const id=documentId.parse(req.params.id);
  const record=(await pool.query('SELECT id FROM outbox WHERE id=$1 AND scope=$2',[id,user.scope])).rows[0];
  requireThat(record,'Notification not found',404);
  const job=await (await readyQueue()).getJob('event-'+id);
  requireThat(job && await job.getState()==='failed','Only failed notifications are eligible for retry');
  await job.retry('failed',{resetAttemptsMade:true});
  await pool.query("INSERT INTO audit(scope,actor,action,resource,after_data,request_id) VALUES ($1,$2,'retry-notification',$3,$4,$5)",[user.scope,user.id,String(id),{queued:true},res.locals.requestId]);
  res.json({id,state:'queued'});
});
integrations.post('/accounting',async(req,res)=>{
  const user=res.locals.user;
  allow(user,'finance');
  const {reference,csv}=z.object({reference:z.number().int().positive().max(2147483647),csv:z.string().max(20000)}).parse(req.body);
  const [header,...rows]=csv.trim().split(/\r?\n/);
  requireThat(header==='account,debit,credit' && rows.length>=2 && rows.length<=100,'Expected account,debit,credit CSV with 2 to 100 rows',422);
  const lines=rows.map(row=>{
    const match=row.match(/^(\d{4}),(\d{1,10}),(\d{1,10})$/);
    requireThat(match,'Invalid accounting CSV row',422);
    const debit=BigInt(match[2]),credit=BigInt(match[3]);
    requireThat(Boolean(debit)!==Boolean(credit),'Use one nonzero side per line',422);
    return [match[1],debit,credit] as [string,bigint,bigint];
  });
  requireThat(lines.reduce((balance,[,debit,credit])=>balance+debit-credit,0n)===0n,'Journal must balance',422);
  const fingerprint=createHash('sha256').update(JSON.stringify(lines.map(([account,debit,credit])=>[account,String(debit),String(credit)]))).digest('hex');
  const result=await transaction(async db=>{
    const key='csv:'+user.scope+':'+reference;
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);
    const prior=(await db.query("SELECT after_data FROM audit WHERE scope=$1 AND action='accounting-import' AND resource=$2",[user.scope,String(reference)])).rows[0];
    if(prior) {
      requireThat(prior.after_data.fingerprint===fingerprint,'Import reference already used');
      return {journal:prior.after_data.journal};
    }
    const journal=await post(db,user,'manual',reference,lines);
    await db.query("INSERT INTO audit(scope,actor,action,resource,after_data,request_id) VALUES ($1,$2,'accounting-import',$3,$4,$5)",[user.scope,user.id,String(reference),{journal,fingerprint},res.locals.requestId]);
    return {journal};
  });
  res.json(result);
});
integrations.get('/vendor/:id',async(req,res)=>{
  const user=res.locals.user;
  allow(user,'procurement');
  const vendor=(await pool.query("SELECT id,name,active FROM partners WHERE id=$1 AND scope=$2 AND kind='vendor'",[documentId.parse(req.params.id),user.scope])).rows[0];
  requireThat(vendor,'Vendor unavailable',404);
  res.json({provider:'local-vendor-mock',vendor,leadDays:5,currency:'USD'});
});
integrations.post('/documents',async(req,res)=>{
  const user=res.locals.user;
  allow(user,'procurement');
  const data=z.object({partner:z.number().int().positive(),name:z.string().max(100).regex(/^[\w .-]+\.pdf$/i),content:z.string().min(8).max(100000).regex(/^[a-zA-Z0-9+/]+={0,2}$/)}).parse(req.body);
  const buffer=Buffer.from(data.content,'base64');
  requireThat(buffer.subarray(0,5).toString()==='%PDF-' && buffer.subarray(-32).includes('%%EOF'),'A PDF file is required',422);
  const hash=createHash('sha256').update(buffer).digest('hex');
  let staged:string|undefined;
  try {
    const result=await transaction(async db=>{
      const partner=(await db.query("SELECT id FROM partners WHERE id=$1 AND scope=$2 AND kind='vendor' FOR UPDATE",[data.partner,user.scope])).rows[0];
      requireThat(partner,'Vendor unavailable',404);
      const prior=(await db.query('SELECT id FROM documents WHERE scope=$1 AND partner=$2 AND content_hash=$3',[user.scope,data.partner,hash])).rows[0];
      if(prior) return prior;
      const storage=randomUUID();
      await mkdir(base,{recursive:true});
      staged=base+storage+'.tmp';
      await writeFile(staged,buffer,{flag:'wx'});
      await rename(staged,base+storage);
      staged=base+storage;
      const document=(await db.query("INSERT INTO documents(scope,partner,name,content_type,content_hash,storage_key) VALUES ($1,$2,$3,'application/pdf',$4,$5) RETURNING id",[user.scope,data.partner,data.name,hash,storage])).rows[0];
      await db.query("INSERT INTO audit(scope,actor,action,resource,after_data,request_id) VALUES ($1,$2,'document',$3,$4,$5)",[user.scope,user.id,String(document.id),{partner:data.partner,name:data.name},res.locals.requestId]);
      return document;
    });
    res.json(result);
  } catch(error) {
    if(staged) await rm(staged,{force:true});
    throw error;
  }
});
integrations.get('/documents/:id',async(req,res)=>{
  const user=res.locals.user;
  allow(user,'procurement','finance');
  const document=(await pool.query('SELECT * FROM documents WHERE id=$1 AND scope=$2',[documentId.parse(req.params.id),user.scope])).rows[0];
  requireThat(document,'Document unavailable',404);
  res.attachment(document.name).type(document.content_type).send(await readFile(base+document.storage_key));
});
