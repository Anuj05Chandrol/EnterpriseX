$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
node scripts/contracts.mjs
if ($LASTEXITCODE) { throw 'Contract export failed' }
node --env-file=.env.local scripts/api-evidence.mjs
if ($LASTEXITCODE) { throw 'API evidence collection failed' }
.\scripts\capstone.ps1
if ($LASTEXITCODE) { throw 'Capstone verification failed' }
.\scripts\test-all.ps1
exit $LASTEXITCODE
