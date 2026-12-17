import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { pool, transaction } from './db';
import { passwordHash } from './password';

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 16) throw new Error('Set a local seed password of at least 16 characters');
  await transaction(async db => {
    await db.query('SELECT pg_advisory_xact_lock(872115)');
    await db.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, checksum text NOT NULL)');
    for (const name of (await readdir('database')).filter(file => /^\d+.*\.sql$/.test(file)).sort()) {
      const sql = await readFile('database/' + name, 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const existing = (await db.query('SELECT checksum FROM migrations WHERE name=$1', [name])).rows[0];
      if (existing && existing.checksum !== checksum) throw new Error('Migration checksum changed: ' + name);
      if (!existing) {
        await db.query(sql);
        await db.query('INSERT INTO migrations VALUES ($1,$2)', [name, checksum]);
      }
      console.log(name, existing ? 'verified' : 'applied');
    }
    await db.query("INSERT INTO organizations VALUES (1,'EnterpriseX Demo'),(2,'Sandbox Organization') ON CONFLICT DO NOTHING");
    await db.query("INSERT INTO scopes VALUES (1,1,'Central','Operations','Main'),(2,1,'East','Distribution','East'),(3,2,'Central','Operations','Main') ON CONFLICT DO NOTHING");
    await db.query("INSERT INTO periods(org,starts,ends) SELECT id,date_trunc('year',current_date)::date,(date_trunc('year',current_date)+ interval '1 year - 1 day')::date FROM organizations ON CONFLICT DO NOTHING");
    for (const [role, scope] of [['admin',1],['procurement',1],['warehouse',1],['sales',1],['finance',1],['manager',1],['east',2],['other',3]] as const) {
      await db.query('INSERT INTO users(email,password,scope,role,approval_limit) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING',
        [role+'@example.test',passwordHash(password),scope,['east','other'].includes(role)?'procurement':role,role==='manager'?10000000:0]);
    }
    await db.query("INSERT INTO partners(scope,kind,name,email) VALUES (1,'vendor','Northline Supply','northline@example.test'),(1,'customer','Juniper Retail','juniper@example.test') ON CONFLICT DO NOTHING");
    await db.query("INSERT INTO products(scope,sku,name,category,unit,reorder) VALUES (1,'AX-100','Assembly kit','Components','each',10),(1,'BX-200','Storage tray','Equipment','each',5) ON CONFLICT DO NOTHING");
    await db.query('INSERT INTO stock(scope,product) SELECT scope,id FROM products ON CONFLICT DO NOTHING');
    if(process.env.REPORTING_DB_PASSWORD) {
      await db.query("DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='enterprise_report') THEN CREATE ROLE enterprise_report LOGIN; END IF; END $$");
      const command=(await db.query("SELECT format('ALTER ROLE enterprise_report PASSWORD %L',$1::text) AS sql",[process.env.REPORTING_DB_PASSWORD])).rows[0].sql;
      await db.query(command);
      await db.query('GRANT USAGE ON SCHEMA public TO enterprise_report');
      await db.query('GRANT SELECT ON orders,products,movements,stock_events,journals,journal_lines TO enterprise_report');
    }
  });
  console.log('Synthetic seed verified');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => pool.end());
