import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { app } from '../api/server';
import { pool,transaction } from '../api/db';
import { diagnostics } from '../api/diagnostics';
import { mkdir,writeFile } from 'node:fs/promises';

const api=request(app);
const sessions:Record<string,{accessToken:string;refreshToken:string}>={};
const roles=['admin','procurement','warehouse','sales','finance','manager','east','other'];
const stamp=randomUUID();
let product:number,vendor:number,customer:number;
const cmd=(role:string,action:string,body:object,key:string=randomUUID())=>api.post('/api/v1/commands/'+action)
  .set('Authorization','Bearer '+sessions[role].accessToken).set('Idempotency-Key',key).send(body);
const get=(role:string,path:string)=>api.get('/api/v1/'+path).set('Authorization','Bearer '+sessions[role].accessToken);
const lines=(quantity:number)=>[{product,quantity}];
async function openOrder(kind:'purchase'|'sale',quantity:number,unitPrice:number) {
  const role=kind==='purchase'?'procurement':'sales';
  const result=await cmd(role,'order',{kind,partner:kind==='purchase'?vendor:customer,lines:[{product,quantity,unitPrice}]}).expect(200);
  const order=result.body.id;
  await cmd(role,'submit',{order}).expect(200);
  await cmd('manager','approve',{order,decision:'approved',comment:'Synthetic verification'}).expect(200);
  await cmd(role,'release',{order}).expect(200);
  return order as number;
}
async function snapshot() {
  return (await pool.query(`SELECT s.quantity,s.reserved,s.value,
    (SELECT count(*) FROM movements WHERE product=$1) AS movements,
    (SELECT count(*) FROM journals WHERE source='movement' AND source_id IN (SELECT id FROM movements WHERE product=$1)) AS journals
    FROM stock s WHERE s.product=$1`,[product])).rows[0];
}
before(async()=>{
  for(const role of roles) {
    const result=await api.post('/api/v1/auth/login').send({email:role+'@example.test',password:process.env.SEED_PASSWORD}).expect(200);
    sessions[role]=result.body;
  }
  const vendorResult=await cmd('procurement','partner',{kind:'vendor',name:'Test vendor '+stamp,email:'vendor@example.test',address:'',taxId:''}).expect(200);
  vendor=vendorResult.body.id;
  const customerResult=await cmd('sales','partner',{kind:'customer',name:'Test customer '+stamp,email:'customer@example.test',address:'',taxId:''}).expect(200);
  customer=customerResult.body.id;
  const productResult=await cmd('warehouse','product',{sku:stamp,name:'Workflow verification item',category:'Synthetic',unit:'each',reorder:2}).expect(200);
  product=productResult.body.id;
});
after(()=>pool.end());

test('OpenAPI contract, health, and invalid or unauthenticated traffic',async()=>{
  await api.get('/health').expect(200);
  await api.get('/ready').expect(200);
  const spec=await api.get('/api/openapi.json').expect(200);
  assert.equal(spec.body.openapi,'3.1.0');
  assert.ok(spec.body.paths['/commands/fulfill'].post.requestBody);
  await api.get('/api/v1/dashboard').expect(401);
  await cmd('finance','pay',{invoice:1,reference:'bad',amount:-1}).expect(400);
});

test('Purchase-to-pay, partial receipt, rollback, duplicate invoice and payment allocation',async()=>{
  const order=await openOrder('purchase',10,1200);
  await cmd('warehouse','fulfill',{order,lines:lines(4)}).expect(200);
  const before=await snapshot();
  assert.deepEqual(before,{quantity:4,reserved:0,value:'4800',movements:'1',journals:'1'});
  await cmd('warehouse','fulfill',{order,lines:[...lines(2),{product:2147483647,quantity:1}]}).expect(409);
  assert.deepEqual(await snapshot(),before,'inventory and journal roll back together');
  await cmd('warehouse','fulfill',{order,lines:lines(7)}).expect(409);
  const invoice={order,reference:'INV-'+stamp,dueDate:'2099-12-31',taxBps:500,lines:lines(3)};
  await cmd('finance','invoice',{...invoice,lines:lines(5)}).expect(409);
  const key=randomUUID();
  const made=await cmd('finance','invoice',invoice,key).expect(200);
  const replay=await cmd('finance','invoice',invoice,key).expect(200);
  assert.deepEqual(replay.body,made.body);
  await cmd('finance','invoice',{...invoice,taxBps:600},key).expect(409);
  await cmd('warehouse','fulfill',{order,lines:lines(6)}).expect(200);
  await cmd('finance','invoice',invoice).expect(409);
  const id=made.body.id;
  assert.equal((await cmd('finance','pay',{invoice:id,amount:1000,reference:'part'}).expect(200)).body.state,'partial');
  await cmd('finance','pay',{invoice:id,amount:2781,reference:'over'}).expect(409);
  assert.equal((await cmd('finance','pay',{invoice:id,amount:2780,reference:'balance'}).expect(200)).body.state,'paid');
  assert.equal((await snapshot()).value,'12000');
  const persisted=(await pool.query('SELECT paid,subtotal+tax AS total FROM invoices WHERE id=$1',[id])).rows[0];
  assert.equal(persisted.paid,persisted.total);
});

test('Order-to-cash and weighted average stock cost',async()=>{
  const purchase=await openOrder('purchase',10,1800);
  await cmd('warehouse','fulfill',{order:purchase,lines:lines(10)}).expect(200);
  const sale=await openOrder('sale',3,2400);
  assert.equal((await snapshot()).reserved,3);
  await cmd('warehouse','fulfill',{order:sale,lines:lines(3)}).expect(200);
  const stock=await snapshot();
  assert.equal(stock.value,'25500');
  assert.equal(stock.quantity,17);
  assert.equal(stock.reserved,0);
  const invoice=await cmd('finance','invoice',{order:sale,reference:'SALE-'+stamp,dueDate:'2099-01-01',taxBps:0,lines:lines(3)}).expect(200);
  await cmd('finance','pay',{invoice:invoice.body.id,amount:7200,reference:'received'}).expect(200);
  const audit=await get('admin','records/audit?q=fulfill').expect(200);
  assert.ok(audit.body.data.length);
});

test('Concurrent receipts cannot overfill, and concurrent retries share one result',async()=>{
  const order=await openOrder('purchase',5,1400);
  const keys=await Promise.all([cmd('warehouse','fulfill',{order,lines:lines(4)}),cmd('warehouse','fulfill',{order,lines:lines(4)})]);
  assert.deepEqual(keys.map(reply=>reply.status).sort(),[200,409]);
  const key=randomUUID();
  const once=await Promise.all([cmd('warehouse','fulfill',{order,lines:lines(1)},key),cmd('warehouse','fulfill',{order,lines:lines(1)},key)]);
  assert.deepEqual(once.map(reply=>reply.status),[200,200]);
  const result=(await pool.query('SELECT fulfilled FROM order_lines WHERE order_id=$1',[order])).rows[0];
  assert.equal(result.fulfilled,5);
});

test('Role, organization, branch, department, warehouse, approval level and revocation',async()=>{
  const result=await cmd('procurement','order',{kind:'purchase',partner:vendor,lines:[{product,quantity:5,unitPrice:200000}]}).expect(200);
  const order=result.body.id;
  await cmd('procurement','submit',{order}).expect(200);
  await cmd('other','submit',{order}).expect(404);
  await cmd('east','submit',{order}).expect(404);
  await cmd('sales','approve',{order,decision:'approved',comment:'Unauthorized'}).expect(403);
  await cmd('finance','approve',{order,decision:'approved',comment:'Out of sequence'}).expect(409);
  assert.equal((await cmd('manager','approve',{order,decision:'approved',comment:'Level one'}).expect(200)).body.state,'submitted');
  assert.equal((await cmd('finance','approve',{order,decision:'approved',comment:'Level two'}).expect(200)).body.state,'approved');
  const over=(await cmd('procurement','order',{kind:'purchase',partner:vendor,lines:[{product,quantity:100,unitPrice:200000}]}).expect(200)).body.id;
  await cmd('procurement','submit',{order:over}).expect(200);
  await cmd('manager','approve',{order:over,decision:'approved',comment:'Over limit'}).expect(403);
  await get('warehouse','records/ledger').expect(403);
  await get('admin','records/access').expect(200);
  const old=sessions.other;
  const rotated=(await api.post('/api/v1/auth/refresh').send({refreshToken:old.refreshToken}).expect(200)).body;
  await api.post('/api/v1/auth/refresh').send({refreshToken:old.refreshToken}).expect(401);
  await api.get('/api/v1/dashboard').set('Authorization','Bearer '+rotated.accessToken).expect(401);
  await api.post('/api/v1/auth/logout').set('Authorization','Bearer '+sessions.east.accessToken).expect(204);
  await get('east','dashboard').expect(401);
});

test('Database rejects unbalanced journals at commit and appended posted lines',async()=>{
  await assert.rejects(transaction(async db=>{
    const posted=(await db.query("INSERT INTO journals(scope,period,source,source_id) SELECT 1,id,'synthetic-imbalance',1 FROM periods WHERE org=1 AND NOT closed RETURNING id")).rows[0];
    await db.query("INSERT INTO journal_lines(journal,account,debit,credit) VALUES ($1,'1000',100,0)",[posted.id]);
  }),{code:'23514'});
  const journals=await pool.query('SELECT id FROM journals LIMIT 1');
  await assert.rejects(pool.query("INSERT INTO journal_lines(journal,account,debit,credit) VALUES ($1,'1000',100,0)",[journals.rows[0].id]),{code:'23514'});
  const imbalance=await pool.query('SELECT journal FROM journal_lines GROUP BY journal HAVING sum(debit)<>sum(credit)');
  assert.equal(imbalance.rowCount,0);
});

test('Vendor integration, file validation, deterministic duplicate upload and download',async()=>{
  const auth='Bearer '+sessions.procurement.accessToken;
  const vendorResponse=await get('procurement','integrations/vendor/'+vendor).expect(200);
  assert.equal(vendorResponse.body.vendor.id,vendor);
  const upload=(content:string)=>api.post('/api/v1/integrations/documents').set('Authorization',auth).send({partner:vendor,name:'sample.pdf',content});
  await upload(Buffer.from('invalid document').toString('base64')).expect(422);
  const data=Buffer.from('%PDF-1.4\n% document signature validation fixture\n%%EOF\n').toString('base64');
  const first=(await upload(data).expect(200)).body;
  assert.deepEqual((await upload(data).expect(200)).body,first);
  await get('procurement','integrations/documents/'+first.id).expect('Content-Type',/application\/pdf/).expect(200);
});

test('Detect and roll back synthetic stock, incomplete fulfillment, and missing-journal incidents',async()=>{
  const order=await openOrder('purchase',6,850);
  const before=await transaction(db=>diagnostics(db,1));
  const rollback=new Error('rollback synthetic fault injection');
  let injected:Record<string,string>|undefined;
  await assert.rejects(transaction(async db=>{
    await db.query('UPDATE stock SET quantity=quantity+1,value=value+1 WHERE scope=1 AND product=$1',[product]);
    await db.query("UPDATE orders SET state='fulfilled' WHERE id=$1",[order]);
    await db.query('INSERT INTO movements(order_id,scope,product,quantity,value) VALUES ($1,1,$2,1,850)',[order,product]);
    injected=await diagnostics(db,1);
    assert.equal(Number(injected.stock_valuation_mismatch),Number(before.stock_valuation_mismatch)+1);
    assert.equal(Number(injected.incomplete_workflows),Number(before.incomplete_workflows)+1);
    assert.equal(Number(injected.unposted_movements),Number(before.unposted_movements)+1);
    throw rollback;
  }),error=>error===rollback);
  const after=await transaction(db=>diagnostics(db,1));
  assert.deepEqual(after,before);
  const report=await cmd('finance','diagnose',{}).expect(200);
  assert.deepEqual(report.body.findings,after);
  await mkdir('evidence/15_incident_simulation',{recursive:true});
  await writeFile('evidence/15_incident_simulation/fault-injection.json',JSON.stringify({before,injected,after},null,2));
});

test('Accounting import validates, deduplicates and reverses balanced CSV',async()=>{
  const authorization='Bearer '+sessions.finance.accessToken;
  const reference=Math.floor(1+Math.random()*2000000000);
  const send=(csv:string)=>api.post('/api/v1/integrations/accounting').set('Authorization',authorization).send({reference,csv});
  await send('account,debit,credit\n1000,100,0\n2000,0,99').expect(422);
  const csv='account,debit,credit\n1000,100,0\n2000,0,100';
  const first=(await send(csv).expect(200)).body;
  assert.deepEqual((await send(csv).expect(200)).body,first);
  await send('account,debit,credit\n1000,101,0\n2000,0,101').expect(409);
  await cmd('finance','reverse',{journal:Number(first.journal)}).expect(200);
  await cmd('finance','reverse',{journal:Number(first.journal)}).expect(409);
  for(const statement of ['profitLoss','balanceSheet','cashFlow']) await get('finance','records/'+statement).expect(200);
});

test('Valued adjustments and scoped transfers preserve inventory and accounting',async()=>{
  const before=await snapshot();
  await cmd('warehouse','adjust',{product,quantity:3,unitPrice:1000,reason:'Verified increase'}).expect(200);
  const adjusted=await snapshot();
  assert.equal(adjusted.quantity,before.quantity+3);
  assert.equal(BigInt(adjusted.value),BigInt(before.value)+3000n);
  const mirror=(await pool.query(`INSERT INTO products(scope,sku,name,category,unit,reorder)
    SELECT 2,sku,name,category,unit,reorder FROM products WHERE id=$1 RETURNING id`,[product])).rows[0].id;
  await pool.query('INSERT INTO stock(scope,product) VALUES (2,$1)',[mirror]);
  await cmd('warehouse','transfer',{product,destination:2,quantity:3,reason:'Warehouse relocation'}).expect(403);
  await cmd('admin','transfer',{product,destination:3,quantity:3,reason:'Out-of-organization relocation'}).expect(404);
  const transferred=(await cmd('admin','transfer',{product,destination:2,quantity:3,reason:'Warehouse relocation'}).expect(200)).body.events;
  const final=await snapshot();
  const target=(await pool.query('SELECT quantity,value FROM stock WHERE scope=2 AND product=$1',[mirror])).rows[0];
  assert.equal(target.quantity,3);
  assert.equal(BigInt(final.value)+BigInt(target.value),BigInt(adjusted.value));
  assert.equal(BigInt(transferred[0].value)+BigInt(transferred[1].value),0n);
  for(const scope of [1,2]) assert.ok(Object.values(await transaction(db=>diagnostics(db,scope))).every(value=>value==='0'));
});

test('Credit notes reduce the unpaid balance with proportional tax and a balanced journal',async()=>{
  const order=await openOrder('sale',2,1250);
  await cmd('warehouse','fulfill',{order,lines:lines(2)}).expect(200);
  const invoice=(await cmd('finance','invoice',{order,reference:'CREDIT-'+stamp,dueDate:'2099-01-01',taxBps:1000,lines:lines(2)}).expect(200)).body.id;
  const credit={invoice,reference:'CN-1',subtotal:500,reason:'Price allowance'};
  const first=(await cmd('finance','credit',credit).expect(200)).body;
  assert.equal(first.tax,'50');
  await cmd('finance','credit',credit).expect(409);
  await cmd('finance','pay',{invoice,reference:'over-credit',amount:2201}).expect(409);
  await cmd('finance','pay',{invoice,reference:'settlement',amount:2200}).expect(200);
  await cmd('finance','credit',{...credit,reference:'CN-2',subtotal:1}).expect(409);
  const result=(await pool.query('SELECT paid,credited_subtotal,credited_tax FROM invoices WHERE id=$1',[invoice])).rows[0];
  assert.deepEqual(result,{paid:'2200',credited_subtotal:'500',credited_tax:'50'});
  assert.equal((await pool.query('SELECT sum(debit-credit) AS balance FROM journal_lines WHERE journal=$1',[first.journal])).rows[0].balance,'0');
});
