$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:PIP_CACHE_DIR = "$PWD/.pip-cache"
New-Item -ItemType Directory -Force .tools/tmp | Out-Null
$env:TEMP = "$PWD/.tools/tmp"
$env:TMP = $env:TEMP
if (!(Test-Path .venv/Scripts/python.exe)) { python -m venv .venv }
if ($LASTEXITCODE) { throw 'Python bootstrap failed' }
& .venv/Scripts/python -m pip install -r finance/requirements.txt
if ($LASTEXITCODE) { throw 'Python install failed' }
npm.cmd ci --cache .npm-cache
if ($LASTEXITCODE) { throw 'Node install failed' }
