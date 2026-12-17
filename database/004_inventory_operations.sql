INSERT INTO accounts VALUES
  ('2300','Internal stock transfer clearing','liability'),
  ('5100','Inventory adjustment expense','expense'),
  ('4100','Inventory adjustment gain','revenue');
CREATE TABLE stock_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  scope integer NOT NULL, product integer NOT NULL,
  quantity integer NOT NULL CHECK(quantity<>0),
  value bigint NOT NULL,
  reason text NOT NULL,
  transfer_key uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK((quantity>0 AND value>=0) OR (quantity<0 AND value<=0)),
  FOREIGN KEY(scope,product) REFERENCES products(scope,id)
);
CREATE TRIGGER stock_events_immutable BEFORE UPDATE OR DELETE ON stock_events FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE INDEX stock_events_scope_date ON stock_events(scope,created_at);
INSERT INTO products(scope,sku,name,category,unit,reorder)
SELECT 2,sku,name,category,unit,reorder FROM products WHERE scope=1 AND sku IN ('AX-100','BX-200') ON CONFLICT DO NOTHING;
INSERT INTO stock(scope,product) SELECT scope,id FROM products WHERE scope=2 ON CONFLICT DO NOTHING;
