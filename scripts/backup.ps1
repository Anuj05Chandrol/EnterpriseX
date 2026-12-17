$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force .data/backups | Out-Null
$backup = ".data/backups/enterprisex-$(Get-Date -Format 'yyyyMMdd-HHmmss').sql"
cmd.exe /d /c "docker compose --env-file .env.local exec -T db pg_dump -U enterprise -d enterprise --no-owner > $backup"
if ($LASTEXITCODE -ne 0 -or (Get-Item $backup).Length -lt 100) { throw 'Backup failed' }
Write-Output $backup
