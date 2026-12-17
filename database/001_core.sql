CREATE TABLE organizations (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE scopes (
 id integer PRIMARY KEY, org integer NOT NULL REFERENCES organizations,
 branch text NOT NULL, department text NOT NULL, warehouse text NOT NULL,
 UNIQUE(org,branch,department,warehouse)
);
CREATE TABLE users (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text UNIQUE NOT NULL,
 password text NOT NULL, scope integer NOT NULL REFERENCES scopes,
 role text NOT NULL CHECK(role IN ('admin','procurement','warehouse','sales','finance','manager')),
 approval_limit bigint NOT NULL DEFAULT 0 CHECK(approval_limit >= 0), active boolean NOT NULL DEFAULT true
);
CREATE TABLE sessions (
 id uuid PRIMARY KEY, user_id bigint NOT NULL REFERENCES users,
 refresh_hash text NOT NULL, expires timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE partners (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 kind text NOT NULL CHECK(kind IN ('vendor','customer')), name text NOT NULL,
 email text NOT NULL, address text NOT NULL DEFAULT '', tax_id text NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true, UNIQUE(scope,kind,name), UNIQUE(scope,id)
);
CREATE TABLE products (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 sku text NOT NULL, name text NOT NULL, category text NOT NULL, unit text NOT NULL,
 reorder integer NOT NULL CHECK(reorder>=0), UNIQUE(scope,sku), UNIQUE(scope,id)
);
CREATE TABLE stock (
 scope integer NOT NULL, product integer NOT NULL, quantity integer NOT NULL DEFAULT 0,
 reserved integer NOT NULL DEFAULT 0, value bigint NOT NULL DEFAULT 0,
 CHECK(quantity>=0 AND reserved BETWEEN 0 AND quantity AND value>=0 AND (quantity>0 OR value=0)),
 PRIMARY KEY(scope,product), FOREIGN KEY(scope,product) REFERENCES products(scope,id)
);
CREATE TABLE orders (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 kind text NOT NULL CHECK(kind IN ('purchase','sale')), partner integer NOT NULL,
 state text NOT NULL CHECK(state IN ('draft','submitted','approved','open','fulfilled','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(scope,id),
 FOREIGN KEY(scope,partner) REFERENCES partners(scope,id)
);
CREATE TABLE order_lines (
 order_id integer NOT NULL, scope integer NOT NULL, product integer NOT NULL,
 quantity integer NOT NULL CHECK(quantity>0), unit_price bigint NOT NULL CHECK(unit_price>0),
 fulfilled integer NOT NULL DEFAULT 0 CHECK(fulfilled>=0 AND fulfilled<=quantity),
 invoiced integer NOT NULL DEFAULT 0 CHECK(invoiced>=0 AND invoiced<=fulfilled),
 PRIMARY KEY(order_id,product), UNIQUE(scope,order_id,product),
 FOREIGN KEY(scope,order_id) REFERENCES orders(scope,id), FOREIGN KEY(scope,product) REFERENCES products(scope,id)
);
CREATE TABLE approvals (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id integer NOT NULL REFERENCES orders,
 actor bigint NOT NULL REFERENCES users, decision text NOT NULL CHECK(decision IN ('approved','rejected')),
 comment text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_id,actor)
);
CREATE TABLE movements (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id integer NOT NULL, scope integer NOT NULL, product integer NOT NULL,
 quantity integer NOT NULL CHECK(quantity<>0), rejected integer NOT NULL DEFAULT 0 CHECK(rejected>=0),
 value bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(scope,order_id,product) REFERENCES order_lines(scope,order_id,product)
);
CREATE TABLE invoices (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL, order_id integer NOT NULL,
 partner integer NOT NULL, reference text NOT NULL, due_date date NOT NULL,
 subtotal bigint NOT NULL CHECK(subtotal>0), tax bigint NOT NULL CHECK(tax>=0),
 paid bigint NOT NULL DEFAULT 0 CHECK(paid BETWEEN 0 AND subtotal+tax),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(scope,order_id) REFERENCES orders(scope,id), FOREIGN KEY(scope,partner) REFERENCES partners(scope,id),
 UNIQUE(scope,partner,reference)
);
CREATE TABLE invoice_lines (
 invoice integer NOT NULL REFERENCES invoices, product integer NOT NULL REFERENCES products,
 quantity integer NOT NULL CHECK(quantity>0), unit_price bigint NOT NULL CHECK(unit_price>0),
 PRIMARY KEY(invoice,product)
);
CREATE TABLE payments (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, invoice integer NOT NULL REFERENCES invoices,
 amount bigint NOT NULL CHECK(amount>0), reference text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(invoice,reference)
);
CREATE TABLE periods (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, org integer NOT NULL REFERENCES organizations,
 starts date NOT NULL, ends date NOT NULL CHECK(ends>=starts), closed boolean NOT NULL DEFAULT false,
 EXCLUDE USING gist (daterange(starts,ends,'[]') WITH &&, (int4range(org,org,'[]')) WITH &&)
);
CREATE TABLE accounts (code text PRIMARY KEY, title text NOT NULL, category text NOT NULL);
INSERT INTO accounts VALUES
 ('1000','Cash','asset'),('1100','Receivables','asset'),('1200','Inventory','asset'),
 ('1300','Input tax','asset'),('2000','Payables','liability'),('2100','Goods received not invoiced','liability'),
 ('2200','Output tax','liability'),('4000','Sales','revenue'),('5000','Cost of goods sold','expense');
CREATE TABLE journals (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 period integer NOT NULL REFERENCES periods, source text NOT NULL, source_id bigint NOT NULL,
 posted_at timestamptz NOT NULL DEFAULT now(), UNIQUE(scope,source,source_id)
);
CREATE TABLE journal_lines (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, journal bigint NOT NULL REFERENCES journals,
 account text NOT NULL REFERENCES accounts, debit bigint NOT NULL CHECK(debit>=0),
 credit bigint NOT NULL CHECK(credit>=0), CHECK((debit>0)<>(credit>0))
);
CREATE FUNCTION check_journal() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target bigint;
BEGIN
 IF TG_TABLE_NAME = 'journals' THEN target = NEW.id; ELSE target = NEW.journal; END IF;
 IF NOT EXISTS (SELECT 1 FROM journal_lines WHERE journal=target GROUP BY journal HAVING sum(debit)=sum(credit)) THEN
   RAISE EXCEPTION 'Journal must balance' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_balanced AFTER INSERT ON journals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_journal();
CREATE CONSTRAINT TRIGGER journal_lines_balanced AFTER INSERT ON journal_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_journal();
CREATE FUNCTION immutable_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Immutable record' USING ERRCODE='23514'; END $$;
CREATE TRIGGER journal_immutable BEFORE UPDATE OR DELETE ON journals FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE TRIGGER journal_line_immutable BEFORE UPDATE OR DELETE ON journal_lines FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE TABLE audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 actor bigint NOT NULL REFERENCES users, action text NOT NULL, resource text NOT NULL,
 before_data jsonb, after_data jsonb NOT NULL, request_id uuid NOT NULL,
 source_ip inet, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE TABLE requests (
 actor bigint NOT NULL REFERENCES users, key text NOT NULL, fingerprint text NOT NULL,
 response jsonb, PRIMARY KEY(actor,key)
);
CREATE TABLE outbox (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 kind text NOT NULL, payload jsonb NOT NULL, published_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE documents (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL, partner integer NOT NULL,
 name text NOT NULL, content_type text NOT NULL, content_hash text NOT NULL, storage_key uuid UNIQUE NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(scope,partner) REFERENCES partners(scope,id),
 UNIQUE(scope,partner,content_hash)
);
CREATE INDEX orders_scope_state ON orders(scope,kind,state,id DESC);
CREATE INDEX movements_scope_date ON movements(scope,created_at);
CREATE INDEX invoices_scope_date ON invoices(scope,created_at);
CREATE INDEX journals_scope_date ON journals(scope,posted_at);
CREATE INDEX journal_lines_journal ON journal_lines(journal);
CREATE INDEX audit_scope_date ON audit(scope,id DESC);
CREATE INDEX outbox_unpublished ON outbox(id) WHERE published_at IS NULL;
