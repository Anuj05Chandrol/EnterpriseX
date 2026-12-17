ALTER TABLE invoices ADD COLUMN credited_subtotal bigint NOT NULL DEFAULT 0 CHECK(credited_subtotal BETWEEN 0 AND subtotal);
ALTER TABLE invoices ADD COLUMN credited_tax bigint NOT NULL DEFAULT 0 CHECK(credited_tax BETWEEN 0 AND tax);
ALTER TABLE invoices ADD CONSTRAINT invoice_unallocated_credit CHECK (paid+credited_subtotal+credited_tax<=subtotal+tax);
CREATE TABLE credit_notes (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, invoice integer NOT NULL REFERENCES invoices,
 reference text NOT NULL, reason text NOT NULL,
 subtotal bigint NOT NULL CHECK(subtotal>0), tax bigint NOT NULL CHECK(tax>=0),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(invoice,reference)
);
CREATE TRIGGER credit_notes_immutable BEFORE UPDATE OR DELETE ON credit_notes FOR EACH ROW EXECUTE FUNCTION immutable_row();
INSERT INTO accounts VALUES ('5200','Purchase allowances','expense');
