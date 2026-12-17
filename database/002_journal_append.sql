CREATE FUNCTION new_journal_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM journals WHERE id=NEW.journal AND xmin::text::bigint=(pg_current_xact_id()::text::bigint % 4294967296)
  ) THEN
    RAISE EXCEPTION 'Posted journal lines are immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_insert_guard BEFORE INSERT ON journal_lines FOR EACH ROW EXECUTE FUNCTION new_journal_only();
