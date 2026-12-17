import { Router } from 'express';
import { z } from 'zod';
import { allow } from './auth';
import { requireThat } from './errors';
import { cachedReport } from './queue';

export const reporting=Router();
reporting.get('/:domain',async(req,res)=>{
  const user=res.locals.user;
  allow(user,'manager','finance');
  const domain=z.enum(['finance','inventory','procurement','sales','consolidated']).parse(req.params.domain);
  const range=z.object({start:z.iso.date(),end:z.iso.date(),format:z.enum(['json','csv']).default('json')}).parse(req.query);
  const secret=process.env.REPORTING_KEY ?? process.env.JWT_SECRET;
  requireThat(secret,'Reporting service configuration unavailable',503);
  const base=process.env.FINANCE_URL ?? 'http://127.0.0.1:8000';
  const url=new URL('/v1/reports/'+domain,base);
  url.search=new URLSearchParams({...range,scope:String(user.scope)}).toString();
  const output=await cachedReport('enterprisex:reports:'+url.search+':'+domain,async()=>{
    const response=await fetch(url,{headers:{'x-reporting-key':secret},signal:AbortSignal.timeout(4000)}).catch(()=>null);
    requireThat(response?.ok,'Reporting service unavailable or request rejected',503);
    return response.text();
  });
  if(range.format==='csv') res.attachment(domain+'.csv').type('text/csv').send(output);
  else res.type('json').send(output);
});
