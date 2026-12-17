$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$folder = 'evidence/03_database_design'
New-Item -ItemType Directory -Force $folder | Out-Null
$sql = @'
SELECT version();
SELECT name FROM migrations ORDER BY name;
SELECT conrelid::regclass AS relation, conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY conrelid::regclass::text,conname;
SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname;
SELECT count(*) AS imbalanced_journals FROM (
  SELECT j.id FROM journals j LEFT JOIN journal_lines l ON l.journal=j.id
  GROUP BY j.id HAVING coalesce(sum(debit-credit),1)<>0
) issues;
EXPLAIN (ANALYZE, BUFFERS) SELECT state,count(*) FROM orders WHERE scope=1 AND kind='purchase' GROUP BY state;
'@
$sql | docker compose --env-file .env.local exec -T db psql -X -v ON_ERROR_STOP=1 -U enterprise -d enterprise | Set-Content -Encoding utf8 "$folder/postgresql-constraints-and-plan.log"
if ($LASTEXITCODE) { throw 'Database evidence query failed' }
docker compose --env-file .env.local ps | Set-Content -Encoding utf8 evidence/09_docker_infrastructure/container-health.log
docker compose --env-file .env.local exec -T redis redis-cli ping | Add-Content evidence/09_docker_infrastructure/container-health.log
