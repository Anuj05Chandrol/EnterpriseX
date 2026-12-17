$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force evidence/16_capstone | Out-Null
node --env-file=.env.local --import tsx --test --test-name-pattern 'Purchase-to-pay' tests/workflows.test.ts |
  Tee-Object -FilePath evidence/16_capstone/purchase-to-pay.log
exit $LASTEXITCODE
