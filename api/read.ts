import { pool } from './db';
import { allow, type User } from './auth';
import { requireThat } from './errors';

const statement = (expression:string, condition:string) =>
  'SELECT a.code AS id,a.title,a.category,coalesce(sum('+expression+'),0) AS balance '+
  'FROM accounts a LEFT JOIN (journal_lines l JOIN journals j ON l.journal=j.id AND j.scope=$1) ON l.account=a.code '+
  'WHERE '+condition+' GROUP BY a.code';

export const views: Record<string,{roles:string[];sql:string}> = {
  vendors:{roles:['procurement','finance','manager'],sql:"SELECT id,name,email,address,tax_id,active FROM partners WHERE scope=$1 AND kind='vendor'"},
  customers:{roles:['sales','finance','manager'],sql:"SELECT id,name,email,address,tax_id,active FROM partners WHERE scope=$1 AND kind='customer'"},
  products:{roles:['warehouse','sales','procurement','manager'],sql:'SELECT p.id,p.sku,p.name,p.category,p.unit,p.reorder,s.quantity,s.reserved,s.quantity-s.reserved AS available,s.value FROM products p JOIN stock s ON (p.scope,p.id)=(s.scope,s.product) WHERE p.scope=$1'},
  procurement:{roles:['procurement','warehouse','finance','manager'],sql:"SELECT o.id,p.name AS partner,o.state,o.created_at FROM orders o JOIN partners p ON p.id=o.partner WHERE o.scope=$1 AND o.kind='purchase'"},
  sales:{roles:['sales','warehouse','finance','manager'],sql:"SELECT o.id,p.name AS partner,o.state,o.created_at FROM orders o JOIN partners p ON p.id=o.partner WHERE o.scope=$1 AND o.kind='sale'"},
  approvals:{roles:['manager','finance'],sql:'SELECT a.id,a.order_id,a.decision,a.comment,a.created_at FROM approvals a JOIN orders o ON o.id=a.order_id WHERE o.scope=$1'},
  movements:{roles:['warehouse','finance','manager'],sql:'SELECT id,order_id,product,quantity,rejected,value,created_at FROM movements WHERE scope=$1'},
  stockEvents:{roles:['warehouse','finance','manager'],sql:'SELECT id,product,quantity,value,reason,transfer_key,created_at FROM stock_events WHERE scope=$1'},
  warehouses:{roles:[],sql:'SELECT target.id,target.branch,target.department,target.warehouse FROM scopes target JOIN scopes origin ON origin.org=target.org WHERE origin.id=$1'},
  invoices:{roles:['finance','manager'],sql:'SELECT id,order_id,reference,due_date,subtotal,tax,paid,credited_subtotal+credited_tax AS credited,subtotal+tax-paid-credited_subtotal-credited_tax AS outstanding FROM invoices WHERE scope=$1'},
  credits:{roles:['finance','manager'],sql:'SELECT c.id,c.invoice,c.reference,c.reason,c.subtotal,c.tax,c.created_at FROM credit_notes c JOIN invoices i ON i.id=c.invoice WHERE i.scope=$1'},
  payments:{roles:['finance','manager'],sql:'SELECT p.id,p.invoice,p.amount,p.reference,p.created_at FROM payments p JOIN invoices i ON i.id=p.invoice WHERE i.scope=$1'},
  ledger:{roles:['finance','manager'],sql:'SELECT l.id,j.id AS journal,j.source,j.source_id,j.posted_at,l.account,a.title,l.debit,l.credit FROM journals j JOIN journal_lines l ON l.journal=j.id JOIN accounts a ON a.code=l.account WHERE j.scope=$1'},
  periods:{roles:['finance','manager'],sql:'SELECT p.id,p.starts,p.ends,p.closed FROM periods p JOIN scopes s ON s.org=p.org WHERE s.id=$1'},
  accounts:{roles:['finance','manager'],sql:'SELECT a.code AS id,a.title,a.category FROM accounts a WHERE EXISTS (SELECT 1 FROM scopes WHERE id=$1)'},
  trialBalance:{roles:['finance','manager'],sql:'SELECT a.code AS id,a.title,a.category,coalesce(sum(l.debit),0) AS debit,coalesce(sum(l.credit),0) AS credit,coalesce(sum(l.debit-l.credit),0) AS balance FROM accounts a LEFT JOIN (journal_lines l JOIN journals j ON l.journal=j.id AND j.scope=$1) ON l.account=a.code GROUP BY a.code'},
  profitLoss:{roles:['finance','manager'],sql:statement("CASE WHEN a.category='revenue' THEN l.credit-l.debit ELSE l.debit-l.credit END","a.category IN ('revenue','expense')")},
  balanceSheet:{roles:['finance','manager'],sql:statement("CASE WHEN a.category='asset' THEN l.debit-l.credit ELSE l.credit-l.debit END","a.category IN ('asset','liability','equity')")+" UNION ALL SELECT 'equity-net','Current earnings','equity',coalesce(sum(l.credit-l.debit),0) FROM journals j JOIN journal_lines l ON l.journal=j.id JOIN accounts a ON a.code=l.account WHERE j.scope=$1 AND a.category IN ('revenue','expense')"},
  cashFlow:{roles:['finance','manager'],sql:"SELECT j.source AS id,coalesce(sum(l.debit),0) AS inflow,coalesce(sum(l.credit),0) AS outflow,coalesce(sum(l.debit-l.credit),0) AS balance FROM journals j JOIN journal_lines l ON l.journal=j.id WHERE j.scope=$1 AND l.account='1000' GROUP BY j.source"},
  audit:{roles:[],sql:'SELECT id,actor,action,resource,before_data,after_data,request_id,created_at FROM audit WHERE scope=$1'},
  access:{roles:[],sql:'SELECT id,email,role,approval_limit,active FROM users WHERE scope=$1'},
  incidents:{roles:['finance'],sql:'SELECT id,actor,findings,created_at FROM incident_runs WHERE scope=$1'},
  policy:{roles:[],sql:'SELECT s.id,coalesce(p.second_level_at,500000) AS second_level_at FROM scopes s LEFT JOIN approval_policies p ON p.scope=s.id WHERE s.id=$1'}
};

export async function records(user:User,module:string,limit:number,offset:number,search:string) {
  requireThat(Object.hasOwn(views,module),'Module not found',404);
  const view=views[module];
  allow(user,...view.roles);
  return (await pool.query('SELECT * FROM ('+view.sql+') v WHERE ($4::text = \'\' OR strpos(lower(to_jsonb(v)::text),lower($4))>0) ORDER BY id DESC LIMIT $2 OFFSET $3',[user.scope,limit,offset,search])).rows;
}

export async function dashboard(user:User) {
  const scope=user.scope;
  const finance=['admin','manager','finance'].includes(user.role);
  const stock=['admin','manager','finance','warehouse','procurement','sales'].includes(user.role);
  const result:Record<string,unknown>={};
  if(finance) Object.assign(result,(await pool.query(`
    SELECT coalesce(sum(credit-debit) FILTER(WHERE account='4000'),0) revenue,
    coalesce(sum(debit-credit) FILTER(WHERE account IN ('5000','5100','5200')),0) expenses,
    coalesce(sum(credit-debit) FILTER(WHERE account IN ('4000','5000')),0) gross_profit,
    coalesce(sum(credit-debit) FILTER(WHERE account IN ('4000','4100','5000','5100','5200')),0) net_profit,
    coalesce(sum(debit-credit) FILTER(WHERE account='1000'),0) cash,
    coalesce(sum(debit-credit) FILTER(WHERE account='1100'),0) receivables,
    coalesce(sum(credit-debit) FILTER(WHERE account='2000'),0) payables
    FROM journals j JOIN journal_lines l ON l.journal=j.id WHERE j.scope=$1`,[scope])).rows[0]);
  if(stock) Object.assign(result,(await pool.query(`
    SELECT coalesce(sum(s.value),0) inventory, count(*) FILTER (WHERE s.quantity-s.reserved<=p.reorder) low_stock
    FROM stock s JOIN products p ON p.id=s.product WHERE s.scope=$1`,[scope])).rows[0]);
  Object.assign(result,(await pool.query(`
    SELECT count(*) FILTER(WHERE kind='purchase') purchase_orders,count(*) FILTER(WHERE kind='sale') sales_orders,
    count(*) FILTER(WHERE state='submitted') pending_approvals FROM orders WHERE scope=$1
    AND ($2::boolean OR kind=$3)`,[scope,['admin','manager','finance','warehouse'].includes(user.role),user.role==='sales'?'sale':'purchase'])).rows[0]);
  return result;
}
