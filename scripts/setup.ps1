$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path .env.local)) {
    $db = [guid]::NewGuid().ToString('N')
    $jwt = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $seed = [guid]::NewGuid().ToString('N')
    @"
POSTGRES_USER=enterprise
POSTGRES_DB=enterprise
POSTGRES_PASSWORD=$db
JWT_SECRET=$jwt
SEED_PASSWORD=$seed
DATABASE_URL=postgresql://enterprise:${db}@127.0.0.1:45432/enterprise
REDIS_URL=redis://127.0.0.1:46379
PORT=4000
"@ | Set-Content -Encoding ascii .env.local
}
if (!(Select-String -Quiet -LiteralPath .env.local -Pattern '^REPORTING_DB_PASSWORD=')) {
    $reportPassword = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $reportKey = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    @("REPORTING_DB_PASSWORD=$reportPassword","REPORTING_KEY=$reportKey","REPORTING_DATABASE_URL=postgresql://enterprise_report:${reportPassword}@127.0.0.1:45432/enterprise") | Add-Content -Encoding ascii .env.local
}
docker compose --env-file .env.local up -d --wait
if ($LASTEXITCODE) { throw 'Infrastructure startup failed' }
npm.cmd run migrate
if ($LASTEXITCODE) { throw 'Migration failed' }
