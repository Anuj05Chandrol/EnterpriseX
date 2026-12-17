param([Parameter(Mandatory)][string]$Backup)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$resolved = (Resolve-Path -LiteralPath $Backup).Path
$check = 'restore_' + [guid]::NewGuid().ToString('N')
docker compose --env-file .env.local exec -T db createdb -U enterprise $check
if ($LASTEXITCODE) { throw 'Could not create verification database' }
try {
  cmd.exe /d /c "docker compose --env-file .env.local exec -T db psql -X -v ON_ERROR_STOP=1 -q -U enterprise -d $check < ""$resolved"""
  if ($LASTEXITCODE) { throw 'Restore failed' }
  docker compose --env-file .env.local exec -T db psql -U enterprise -d $check -c 'SELECT count(*) AS restored_journals FROM journals;'
  if ($LASTEXITCODE) { throw 'Restore verification failed' }
} finally {
  docker compose --env-file .env.local exec -T db dropdb -U enterprise $check | Out-Null
}
