$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
foreach ($name in @('api','worker','web','finance')) {
  $marker = ".data/$name.pid"
  if (!(Test-Path $marker)) { continue }
  $saved = Get-Content $marker | ConvertFrom-Json
  $running = Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
  if ($running -and $running.StartTime.ToFileTimeUtc() -eq [long]$saved.Start) { Stop-Process -Id $saved.Id }
  Remove-Item -LiteralPath $marker
}
docker compose --env-file .env.local stop
if ($LASTEXITCODE) { throw 'Infrastructure stop failed' }
