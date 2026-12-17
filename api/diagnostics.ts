import type { Transaction } from './db';

export async function diagnostics(db:Transaction,scope:number) {
  return (await db.query(`
    SELECT
      (SELECT count(*) FROM (SELECT j.id FROM journals j LEFT JOIN journal_lines l ON l.journal=j.id
        WHERE j.scope=$1 GROUP BY j.id HAVING coalesce(sum(debit-credit),1)<>0) x) AS ledger_imbalance,
      (SELECT count(*) FROM (SELECT partner,reference FROM invoices WHERE scope=$1
        GROUP BY partner,reference HAVING count(*)>1) x) AS duplicate_invoices,
      (SELECT count(*) FROM stock s LEFT JOIN (
        SELECT scope,product,sum(quantity) quantity,sum(value) value FROM (
          SELECT scope,product,quantity,value FROM movements WHERE scope=$1
          UNION ALL SELECT scope,product,quantity,value FROM stock_events WHERE scope=$1
        ) combined GROUP BY scope,product
      ) m USING(scope,product) WHERE s.scope=$1 AND (s.quantity<>coalesce(m.quantity,0) OR s.value<>coalesce(m.value,0))) AS stock_valuation_mismatch,
      (SELECT count(*) FROM orders o WHERE o.scope=$1 AND o.state='fulfilled' AND EXISTS (
        SELECT 1 FROM order_lines l WHERE l.order_id=o.id AND l.quantity<>l.fulfilled)) AS incomplete_workflows,
      (SELECT count(*) FROM (
        SELECT id,scope,value,'movement' AS source FROM movements WHERE scope=$1
        UNION ALL SELECT id,scope,value,'stock-event' FROM stock_events WHERE scope=$1
      ) m LEFT JOIN journals j ON j.scope=m.scope AND j.source=m.source AND j.source_id=m.id
        WHERE m.value<>0 AND j.id IS NULL) AS unposted_movements`,[scope])).rows[0] as Record<string,string>;
}
