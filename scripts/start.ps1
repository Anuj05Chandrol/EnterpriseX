$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force .data/logs | Out-Null
$env:NEXT_TELEMETRY_DISABLED = '1'
$services = @{
    api = @('node','--env-file=.env.local --import tsx api/index.ts')
    web = @('node','node_modules/next/dist/bin/next dev --hostname 127.0.0.1')
    worker = @('node','--env-file=.env.local --import tsx api/worker.ts')
    finance = @('.venv/Scripts/python.exe','-m finance.run')
}
foreach ($name in $services.Keys) {
    $marker = ".data/$name.pid"
    if (Test-Path $marker) {
        $saved = Get-Content $marker | ConvertFrom-Json
        $running = Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
        if ($running -and $running.StartTime.ToFileTimeUtc() -eq [long]$saved.Start) { continue }
    }
    $parameters = @{FilePath=$services[$name][0]; ArgumentList=$services[$name][1]; WindowStyle='Hidden'; PassThru=$true; RedirectStandardOutput=".data/logs/$name.log"; RedirectStandardError=".data/logs/$name.error.log"}
    $proc = Start-Process @parameters
    @{Id=$proc.Id; Start=$proc.StartTime.ToFileTimeUtc().ToString()} | ConvertTo-Json | Set-Content $marker
}
Write-Output 'Web http://localhost:3000 | Express http://localhost:4000/api/docs | FastAPI http://localhost:8000/docs'
