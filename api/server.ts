import { createHash, randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import swagger from 'swagger-ui-express';
import { z } from 'zod';
import { authenticate,login,refresh,type User } from './auth';
import { pool,transaction } from './db';
import { BusinessError,requireThat } from './errors';
import { openapi } from './openapi';
import { integrations } from './integrations';
import { reporting } from './reporting';
import { dashboard,records } from './read';
import { execute,schemas,type Action } from './workflow';

export const app=express();
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{scriptSrc:["'self'","'unsafe-inline'"],upgradeInsecureRequests:null}}}));
app.use((req,res,next)=>{
  res.locals.requestId=randomUUID();
  res.set('X-Request-Id',res.locals.requestId);
  res.set('Cache-Control','no-store');
  const start=performance.now();
  res.on('finish',()=>console.log(JSON.stringify({requestId:res.locals.requestId,method:req.method,path:req.path,status:res.statusCode,ms:Math.round(performance.now()-start)})));
  if(['http://localhost:3000','http://127.0.0.1:3000'].includes(req.get('Origin') ?? '')) {
    res.set('Access-Control-Allow-Origin',req.get('Origin'));
    res.set('Access-Control-Allow-Headers','authorization,content-type,idempotency-key');
    res.set('Access-Control-Allow-Methods','GET,POST,OPTIONS');
    res.vary('Origin');
  }
  if(req.method==='OPTIONS') { res.sendStatus(204); return; }
  next();
});
app.use(express.json({limit:'128kb'}));
app.get('/health',(_req,res)=>res.json({status:'ok'}));
app.get('/ready',async(_req,res)=>{await pool.query('SELECT 1 FROM migrations LIMIT 1'); res.json({status:'ready'});});
app.get('/api/openapi.json',(_req,res)=>res.json(openapi));
app.use('/api/docs',(req,res,next)=>{
  if(['/swagger-ui-bundle.js','/swagger-ui.css','/favicon-32x32.png'].includes(req.path)) res.set('Cross-Origin-Resource-Policy','cross-origin');
  next();
});
app.use('/api/docs',swagger.serve,swagger.setup(openapi));
const router=express.Router();
app.use('/api/v1',router);

const attempts=new Map<string,{count:number;expires:number}>();
router.post('/auth/login',async(req,res)=>{
  const input=z.object({email:z.email().max(254),password:z.string().min(1).max(128)}).parse(req.body);
  const now=Date.now();
  for(const [key,value] of attempts) if(value.expires<=now) attempts.delete(key);
  const key=req.ip ?? 'local';
  const attempt=attempts.get(key) ?? {count:0,expires:now+60000};
  requireThat(attempt.count<45,'Too many login attempts',429);
  attempt.count++;
  attempts.set(key,attempt);
  res.json(await login(input.email,input.password));
});
router.post('/auth/refresh',async(req,res)=>res.json(await refresh(z.object({refreshToken:z.string().max(100)}).parse(req.body).refreshToken)));
router.use(authenticate);
router.use('/integrations',integrations);
router.use('/reports',reporting);
router.post('/auth/logout',async(_req,res)=>{
  await pool.query('UPDATE sessions SET revoked=true WHERE id=$1',[res.locals.session]);
  res.sendStatus(204);
});
router.get('/dashboard',async(_req,res)=>res.json(await dashboard(res.locals.user)));
router.get('/records/:module',async(req,res)=>{
  const {limit,offset,q}=z.object({limit:z.coerce.number().int().min(1).max(100).default(25),offset:z.coerce.number().int().min(0).max(100000).default(0),q:z.string().max(100).default('')}).parse(req.query);
  const data=await records(res.locals.user,req.params.module,limit,offset,q);
  if(req.query.format==='csv') {
    const fields=Object.keys(data[0] ?? {});
    const cell=(value:unknown)=>{
      let string=value instanceof Date?value.toISOString():typeof value==='object'?JSON.stringify(value):String(value ?? '');
      if(typeof value==='string' && /^[\s]*[=+@-]/.test(string)) string="'"+string;
      return '"'+string.replaceAll('"','""')+'"';
    };
    res.type('text/csv').attachment(req.params.module+'.csv').send([fields.join(','),...data.map(row=>fields.map(key=>cell(row[key])).join(','))].join('\r\n'));
  } else res.json({data,limit,offset});
});
router.post('/commands/:action',async(req,res)=>{
  const action=req.params.action as Action;
  requireThat(Object.hasOwn(schemas,action),'Command not found',404);
  const input=schemas[action].parse(req.body);
  const key=z.string().trim().min(8).max(120).parse(req.get('Idempotency-Key'));
  const user:User=res.locals.user;
  const fingerprint=createHash('sha256').update(JSON.stringify([action,input])).digest('hex');
  const result=await transaction(async db=>{
    const inserted=await db.query('INSERT INTO requests(actor,key,fingerprint) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[user.id,key,fingerprint]);
    if(!inserted.rowCount) {
      const saved=(await db.query('SELECT fingerprint,response FROM requests WHERE actor=$1 AND key=$2',[user.id,key])).rows[0];
      requireThat(saved.fingerprint===fingerprint,'Idempotency key already used for different input');
      return saved.response;
    }
    const output=await execute(db,user,action,input);
    await db.query('INSERT INTO audit(scope,actor,action,resource,before_data,after_data,request_id,source_ip) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [user.scope,user.id,action,String(output.id ?? output.journal),output.previousState?{state:output.previousState}:null,output,res.locals.requestId,req.ip]);
    await db.query('UPDATE requests SET response=$3 WHERE actor=$1 AND key=$2',[user.id,key,output]);
    return output;
  });
  res.json(result);
});
app.use((_req,res)=>res.status(404).json({error:'Route not found',requestId:res.locals.requestId}));
const errors:ErrorRequestHandler=(error,_req,res,_next)=>{
  let status=500,message='Unexpected server error';
  if(error instanceof BusinessError) {status=error.status;message=error.message;}
  else if(error instanceof z.ZodError) {status=400;message=error.issues.map(issue=>issue.path.join('.')+': '+issue.message).join('; ');}
  else if(error.code==='23505') {status=409;message='A record already exists with that reference';}
  else if(['23503','23514','22P02'].includes(error.code)) {status=409;message='The operation violates a data constraint';}
  else if(['55P03','40001','40P01','ECONNREFUSED'].includes(error.code)) {status=503;message='Dependency temporarily unavailable. Retry with the same key.';}
  else if(error.status===400 || error.status===413) {status=error.status;message='Invalid or oversized request body';}
  if(status===500) console.error(JSON.stringify({requestId:res.locals.requestId,errorCode:error.code ?? error.name}));
  res.status(status).json({error:message,requestId:res.locals.requestId});
};
app.use(errors);
