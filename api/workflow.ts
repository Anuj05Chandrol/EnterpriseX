import { z } from 'zod';
import { type Transaction } from './db';
import { allow, type User } from './auth';
import { requireThat } from './errors';
import { diagnostics } from './diagnostics';
import { recordStockChange } from './inventory';

const id = z.number().int().positive().max(2147483647);
const quantity = z.number().int().positive().max(100000);
const cents = z.number().int().positive().max(100000000);
const short = z.string().trim().min(1).max(120);
const lines = <T extends z.ZodRawShape>(extra: T) => z.array(z.object({product:id,quantity,...extra})).min(1).max(30)
  .refine(items => new Set(items.map(item => Reflect.get(item,'product'))).size===items.length,'Duplicate product');
export const schemas = {
  order: z.object({kind:z.enum(['purchase','sale']),partner:id,lines:lines({unitPrice:cents})}),
  submit: z.object({order:id}),
  approve: z.object({order:id,decision:z.enum(['approved','rejected']),comment:z.string().trim().min(1).max(500)}),
  release: z.object({order:id}),
  fulfill: z.object({order:id,lines:lines({rejected:z.number().int().min(0).max(100000).optional()})}),
  invoice: z.object({order:id,reference:short,dueDate:z.iso.date(),taxBps:z.number().int().min(0).max(10000),lines:lines({})}),
  pay: z.object({invoice:id,reference:short,amount:cents}),
  credit: z.object({invoice:id,reference:short,subtotal:cents,reason:short}),
  partner: z.object({kind:z.enum(['vendor','customer']),name:short,email:z.email(),address:z.string().max(300),taxId:z.string().max(80)}),
  partnerStatus: z.object({partner:id,active:z.boolean()}),
  product: z.object({sku:short,name:short,category:short,unit:short,reorder:z.number().int().min(0).max(100000)}),
  reverse: z.object({journal:id}),
  close: z.object({period:id}),
  policy: z.object({threshold:cents}),
  access: z.object({user:id,approvalLimit:z.number().int().min(0).max(100000000),active:z.boolean()}),
  diagnose: z.object({}),
  adjust: z.object({product:id,quantity:z.number().int().min(-100000).max(100000).refine(value=>value!==0),unitPrice:z.number().int().min(0).max(100000000).optional(),reason:short}),
  transfer: z.object({product:id,destination:id,quantity,reason:short}),
  journal: z.object({reference:id,lines:z.array(z.object({account:short,debit:z.number().int().min(0).max(100000000),credit:z.number().int().min(0).max(100000000)})).min(2).max(100)})
};
export type Action = keyof typeof schemas;
type Line = {product:number; quantity:number; unit_price:string; fulfilled:number; invoiced:number};
type Posting = [account:string, debit:bigint, credit:bigint];

export async function post(db: Transaction,user: User, source: string, sourceId: number | string, lines: Posting[]) {
  const period = (await db.query('SELECT id FROM periods WHERE org=$1 AND current_date BETWEEN starts AND ends AND NOT closed FOR SHARE',[user.org])).rows[0];
  requireThat(period,'No open posting period');
  const journal = (await db.query('INSERT INTO journals(scope,period,source,source_id) VALUES ($1,$2,$3,$4) RETURNING id',[user.scope,period.id,source,sourceId])).rows[0].id;
  for (const [account,debit,credit] of lines.filter(line => line[1] || line[2])) {
    await db.query('INSERT INTO journal_lines(journal,account,debit,credit) VALUES ($1,$2,$3,$4)',[journal,account,debit,credit]);
  }
  return journal as string;
}

const total = (lines: Line[]) => lines.reduce((sum,line) => sum+BigInt(line.unit_price)*BigInt(line.quantity),0n);
const movementAccounts = (kind: string, value: bigint): Posting[] => kind==='purchase'
  ? [['1200',value,0n],['2100',0n,value]]
  : [['5000',value,0n],['1200',0n,value]];

export async function execute(db: Transaction,user: User,action: Action,input: unknown): Promise<Record<string,unknown>> {
  const scope = user.scope;
  switch(action) {
    case 'adjust':
    case 'transfer': {
      allow(user,...(action==='adjust'?['warehouse']:[]));
      const transfer=action==='transfer';
      const inputData=transfer?schemas.transfer.parse(input):schemas.adjust.parse(input);
      const changes=await recordStockChange(db,user,{...inputData,quantity:transfer?-inputData.quantity:inputData.quantity});
      for(const change of changes) {
        const amount=change.signedValue;
        if(amount>0n) await post(db,{...user,scope:change.scope},'stock-event',change.id,[['1200',amount,0n],[transfer?'2300':'4100',0n,amount]]);
        if(amount<0n) await post(db,{...user,scope:change.scope},'stock-event',change.id,[[transfer?'2300':'5100',-amount,0n],['1200',0n,-amount]]);
      }
      return {id:changes[0].id,events:changes.map(change=>({id:change.id,scope:change.scope,value:String(change.signedValue)}))};
    }
    case 'diagnose': {
      allow(user,'finance');
      const findings=await diagnostics(db,scope);
      const row=(await db.query('INSERT INTO incident_runs(scope,actor,findings) VALUES ($1,$2,$3) RETURNING id',[scope,user.id,findings])).rows[0];
      return {...row,findings};
    }
    case 'policy': {
      allow(user);
      const v=schemas.policy.parse(input);
      await db.query('INSERT INTO approval_policies VALUES ($1,$2) ON CONFLICT(scope) DO UPDATE SET second_level_at=excluded.second_level_at',[scope,v.threshold]);
      return {id:scope,threshold:v.threshold};
    }
    case 'access': {
      allow(user);
      const v=schemas.access.parse(input);
      requireThat(String(v.user)!==user.id,'Changes to your own account are restricted');
      const row=(await db.query('UPDATE users SET approval_limit=$3,active=$4 WHERE id=$1 AND scope=$2 RETURNING id,approval_limit,active',[v.user,scope,v.approvalLimit,v.active])).rows[0];
      requireThat(row,'User not found',404);
      if(!v.active) await db.query('UPDATE sessions SET revoked=true WHERE user_id=$1',[v.user]);
      return row;
    }
    case 'partner': {
      const v=schemas.partner.parse(input);
      allow(user,v.kind==='vendor'?'procurement':'sales');
      return (await db.query('INSERT INTO partners(scope,kind,name,email,address,tax_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',[scope,v.kind,v.name,v.email,v.address,v.taxId])).rows[0];
    }
    case 'partnerStatus': {
      const v=schemas.partnerStatus.parse(input);
      const partner=(await db.query('SELECT kind,active FROM partners WHERE scope=$1 AND id=$2 FOR UPDATE',[scope,v.partner])).rows[0];
      requireThat(partner,'Partner unavailable',404);
      allow(user,partner.kind==='vendor'?'procurement':'sales');
      await db.query('UPDATE partners SET active=$3 WHERE scope=$1 AND id=$2',[scope,v.partner,v.active]);
      return {id:v.partner,state:v.active?'active':'inactive',previousState:partner.active?'active':'inactive'};
    }
    case 'product': {
      allow(user,'warehouse');
      const v=schemas.product.parse(input);
      const {id}=(await db.query('INSERT INTO products(scope,sku,name,category,unit,reorder) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',[scope,v.sku,v.name,v.category,v.unit,v.reorder])).rows[0];
      await db.query('INSERT INTO stock(scope,product) VALUES ($1,$2)',[scope,id]);
      return {id};
    }
    case 'order': {
      const v=schemas.order.parse(input);
      allow(user,v.kind==='purchase'?'procurement':'sales');
      const partner=(await db.query('SELECT id FROM partners WHERE scope=$1 AND id=$2 AND kind=$3 AND active',[scope,v.partner,v.kind==='purchase'?'vendor':'customer'])).rows[0];
      requireThat(partner,'Partner unavailable',404);
      const {id}=(await db.query("INSERT INTO orders(scope,kind,partner,state) VALUES ($1,$2,$3,'draft') RETURNING id",[scope,v.kind,v.partner])).rows[0];
      for(const line of v.lines) {
        await db.query('INSERT INTO order_lines(order_id,scope,product,quantity,unit_price) VALUES ($1,$2,$3,$4,$5)',[id,scope,line.product,line.quantity,line.unitPrice]);
      }
      return {id,state:'draft'};
    }
    case 'pay': {
      allow(user,'finance');
      const v=schemas.pay.parse(input);
      const inv=(await db.query('SELECT i.*,o.kind FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.scope=$1 AND i.id=$2 FOR UPDATE OF i',[scope,v.invoice])).rows[0];
      requireThat(inv,'Invoice not found',404);
      const amount=BigInt(v.amount);
      const remaining=BigInt(inv.subtotal)+BigInt(inv.tax)-BigInt(inv.paid)-BigInt(inv.credited_subtotal)-BigInt(inv.credited_tax);
      requireThat(amount<=remaining,'Payment exceeds the outstanding balance');
      const {id}=(await db.query('INSERT INTO payments(invoice,amount,reference) VALUES ($1,$2,$3) RETURNING id',[v.invoice,amount,v.reference])).rows[0];
      await db.query('UPDATE invoices SET paid=paid+$2 WHERE id=$1',[v.invoice,amount]);
      const journal=await post(db,user,'payment',id,inv.kind==='purchase'
        ? [['2000',amount,0n],['1000',0n,amount]]
        : [['1000',amount,0n],['1100',0n,amount]]);
      return {id,journal,state:amount===remaining?'paid':'partial'};
    }
    case 'credit': {
      allow(user,'finance');
      const v=schemas.credit.parse(input);
      const inv=(await db.query('SELECT i.*,o.kind FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.scope=$1 AND i.id=$2 FOR UPDATE OF i',[scope,v.invoice])).rows[0];
      requireThat(inv,'Invoice not found',404);
      const amount=BigInt(v.subtotal),base=BigInt(inv.subtotal),tax=BigInt(inv.tax);
      const credited=BigInt(inv.credited_subtotal),priorTax=BigInt(inv.credited_tax);
      const creditTax=((credited+amount)*tax+base/2n)/base-priorTax;
      requireThat(credited+amount<=base && amount+creditTax<=base+tax-BigInt(inv.paid)-credited-priorTax,'Credit exceeds the unpaid invoice balance');
      const {id}=(await db.query('INSERT INTO credit_notes(invoice,reference,reason,subtotal,tax) VALUES ($1,$2,$3,$4,$5) RETURNING id',[v.invoice,v.reference,v.reason,amount,creditTax])).rows[0];
      await db.query('UPDATE invoices SET credited_subtotal=credited_subtotal+$2,credited_tax=credited_tax+$3 WHERE id=$1',[v.invoice,amount,creditTax]);
      const journal=await post(db,user,'credit',id,inv.kind==='sale'
        ? [['4000',amount,0n],['2200',creditTax,0n],['1100',0n,amount+creditTax]]
        : [['2000',amount+creditTax,0n],['1300',0n,creditTax],['5200',0n,amount]]);
      return {id,journal,subtotal:String(amount),tax:String(creditTax)};
    }
    case 'close': {
      allow(user,'finance');
      const v=schemas.close.parse(input);
      requireThat((await db.query('UPDATE periods SET closed=true WHERE id=$1 AND org=$2 AND NOT closed',[v.period,user.org])).rowCount,'Open period not found',404);
      return {id:v.period,state:'closed'};
    }
    case 'journal': {
      allow(user,'finance');
      const v=schemas.journal.parse(input);
      requireThat(v.lines.every(line=>(line.debit>0)!==(line.credit>0)) &&
        v.lines.reduce((balance,line)=>balance+line.debit-line.credit,0)===0,'Journal must balance');
      return {journal:await post(db,user,'manual',v.reference,v.lines.map(line=>[line.account,BigInt(line.debit),BigInt(line.credit)]))};
    }
    case 'reverse': {
      allow(user,'finance');
      const v=schemas.reverse.parse(input);
      const entry=(await db.query("SELECT id FROM journals WHERE scope=$1 AND id=$2 AND source='manual'",[scope,v.journal])).rows[0];
      requireThat(entry,'Reversal requires a manual journal',409);
      const source=(await db.query('SELECT account,debit,credit FROM journal_lines WHERE journal=$1',[v.journal])).rows;
      return {journal:await post(db,user,'reversal',v.journal,source.map(line=>[line.account,BigInt(line.credit),BigInt(line.debit)]))};
    }
  }

  const v=schemas[action].parse(input);
  const order=(await db.query('SELECT * FROM orders WHERE scope=$1 AND id=$2 FOR UPDATE',[scope,v.order])).rows[0];
  requireThat(order,'Order not found',404);
  const recorded: Line[]=(await db.query('SELECT * FROM order_lines WHERE order_id=$1 ORDER BY product',[order.id])).rows;
  const orderRole=order.kind==='purchase'?'procurement':'sales';
  let state=order.state as string;
  switch(action) {
    case 'submit':
      allow(user,orderRole);
      requireThat(state==='draft','Only draft orders can be submitted');
      state='submitted';
      break;
    case 'approve': {
      allow(user,'manager','finance');
      const approval=schemas.approve.parse(input);
      requireThat(state==='submitted','Order is not awaiting approval');
      const amount=total(recorded);
      const policy=(await db.query('SELECT second_level_at FROM approval_policies WHERE scope=$1',[scope])).rows[0];
      const level=amount>=BigInt(policy?.second_level_at ?? 500000);
      requireThat(user.role==='admin' || user.role==='finance' && level || user.role==='manager' && amount<=BigInt(user.approval_limit),'Approval limit or level exceeded',403);
      const prior=(await db.query("SELECT u.role FROM approvals a JOIN users u ON u.id=a.actor WHERE order_id=$1 AND decision='approved'",[order.id])).rows;
      requireThat(user.role!=='finance' || prior.some(row=>row.role==='manager'),'Manager approval required first');
      await db.query('INSERT INTO approvals(order_id,actor,decision,comment) VALUES ($1,$2,$3,$4)',[order.id,user.id,approval.decision,approval.comment]);
      if(approval.decision==='rejected') state='rejected';
      else if(!level || user.role!=='manager') state='approved';
      break;
    }
    case 'release':
      allow(user,orderRole);
      requireThat(state==='approved','Order must be approved before release');
      if(order.kind==='sale') {
        for(const line of recorded) {
          requireThat((await db.query('UPDATE stock SET reserved=reserved+$3 WHERE scope=$1 AND product=$2 AND quantity-reserved >= $3',[scope,line.product,line.quantity])).rowCount,'Insufficient available inventory');
        }
      }
      state='open';
      await db.query('INSERT INTO outbox(scope,kind,payload) VALUES ($1,$2,$3)',[scope,'order-released',{order:order.id,kind:order.kind}]);
      break;
    case 'fulfill': {
      allow(user,'warehouse');
      requireThat(state==='open','Order must be open');
      const data=schemas.fulfill.parse(input);
      for(const item of [...data.lines].sort((a,b)=>a.product-b.product)) {
        const line=recorded.find(row=>row.product===item.product);
        requireThat(line && line.fulfilled+item.quantity+(item.rejected ?? 0)<=line.quantity,'Quantity exceeds the remaining order balance');
        const incoming=order.kind==='purchase';
        requireThat(incoming || !item.rejected,'Rejected units apply only to receipts',422);
        const stock=(await db.query('SELECT * FROM stock WHERE scope=$1 AND product=$2 FOR UPDATE',[scope,item.product])).rows[0];
        const units=BigInt(item.quantity);
        const stockValue=BigInt(stock.value);
        const value=incoming ? units*BigInt(line.unit_price) : (stockValue*units+BigInt(stock.quantity)/2n)/BigInt(stock.quantity);
        const sign=incoming?1:-1;
        await db.query('UPDATE stock SET quantity=quantity+$3,reserved=reserved-$4,value=value+$5 WHERE scope=$1 AND product=$2',[scope,item.product,sign*item.quantity,incoming?0:item.quantity,BigInt(sign)*value]);
        const movement=(await db.query('INSERT INTO movements(order_id,scope,product,quantity,rejected,value) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',[order.id,scope,item.product,sign*item.quantity,item.rejected ?? 0,BigInt(sign)*value])).rows[0];
        if(value>0n) await post(db,user,'movement',movement.id,movementAccounts(order.kind,value));
        await db.query('UPDATE order_lines SET fulfilled=fulfilled+$3 WHERE order_id=$1 AND product=$2',[order.id,item.product,item.quantity]);
        line.fulfilled+=item.quantity;
      }
      if(recorded.every(line=>line.fulfilled===line.quantity)) state='fulfilled';
      break;
    }
    case 'invoice': {
      allow(user,'finance');
      requireThat(['open','fulfilled'].includes(state),'Order must be released');
      const data=schemas.invoice.parse(input);
      const matched=data.lines.map(item=>{
        const line=recorded.find(row=>row.product===item.product);
        requireThat(line && line.invoiced+item.quantity<=line.fulfilled,'Invoice exceeds matched receipt or dispatch');
        return {...line,quantity:item.quantity};
      });
      const subtotal=total(matched);
      const tax=(subtotal*BigInt(data.taxBps)+5000n)/10000n;
      const {id}=(await db.query('INSERT INTO invoices(scope,order_id,partner,reference,due_date,subtotal,tax) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',[scope,order.id,order.partner,data.reference,data.dueDate,subtotal,tax])).rows[0];
      for(const line of matched) {
        await db.query('INSERT INTO invoice_lines VALUES ($1,$2,$3,$4)',[id,line.product,line.quantity,line.unit_price]);
        await db.query('UPDATE order_lines SET invoiced=invoiced+$3 WHERE order_id=$1 AND product=$2',[order.id,line.product,line.quantity]);
      }
      const journal=await post(db,user,'invoice',id,order.kind==='purchase'
        ? [['2100',subtotal,0n],['1300',tax,0n],['2000',0n,subtotal+tax]]
        : [['1100',subtotal+tax,0n],['4000',0n,subtotal],['2200',0n,tax]]);
      return {id,journal,subtotal:String(subtotal),tax:String(tax),order:order.id};
    }
  }
  if(state!==order.state) await db.query('UPDATE orders SET state=$2 WHERE id=$1',[order.id,state]);
  return {id:order.id,state,previousState:order.state};
}
