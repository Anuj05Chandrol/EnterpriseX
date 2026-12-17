CREATE TABLE approval_policies (
 scope integer PRIMARY KEY REFERENCES scopes,
 second_level_at bigint NOT NULL DEFAULT 500000 CHECK(second_level_at>0)
);
CREATE TABLE incident_runs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, scope integer NOT NULL REFERENCES scopes,
 actor bigint NOT NULL REFERENCES users, findings jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER incident_immutable BEFORE UPDATE OR DELETE ON incident_runs FOR EACH ROW EXECUTE FUNCTION immutable_row();
CREATE INDEX incidents_scope ON incident_runs(scope,id DESC);
