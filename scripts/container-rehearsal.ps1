$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$compose = @('compose','--env-file','.env.local','-f','docker-compose.yml','-f','docker-compose.app.yml')
$services = @('api','finance','worker','web')
$containers = @{}
function Invoke-Docker {
    param([string[]]$Parameters)
    docker @Parameters
    if ($LASTEXITCODE) { throw "Docker command failed with exit code $LASTEXITCODE" }
}
function Test-ContainerEndpoint {
    param([string]$Container,[string]$Url,[string]$Expected,[string]$Client)
    for ($attempt=0; $attempt -lt 15; $attempt++) {
        if ($Client -eq 'python') {
            docker exec $Container python -c "import urllib.request; print(urllib.request.urlopen('$Url',timeout=3).status)" 2>$null | ForEach-Object { $code=$_ }
        } else {
            docker exec $Container node -e "fetch('$Url',{signal:AbortSignal.timeout(3000)}).then(r=>console.log(r.status)).catch(()=>process.exit(1))" 2>$null | ForEach-Object { $code=$_ }
        }
        if ($LASTEXITCODE -eq 0 -and $code -eq $Expected) {
            Write-Output "$Container $Url HTTP $code"
            return
        }
        Start-Sleep -Seconds 2
    }
    throw "Container endpoint did not return HTTP $Expected"
}
try {
    Invoke-Docker -Parameters ($compose + @('build','api','finance'))
    foreach ($service in $services) {
        $name = "enterprisex-assessment8-rehearsal-$service"
        Invoke-Docker -Parameters ($compose + @('run','--detach','--rm','--no-deps','--use-aliases','--name',$name,$service))
        $containers[$service] = $name
    }
    Test-ContainerEndpoint $containers.api 'http://127.0.0.1:4000/ready' '200' 'node'
    Test-ContainerEndpoint $containers.finance 'http://127.0.0.1:8000/health' '200' 'python'
    Test-ContainerEndpoint $containers.web 'http://127.0.0.1:3000/' '200' 'node'
    Test-ContainerEndpoint $containers.web 'http://127.0.0.1:3000/erp-api/dashboard' '401' 'node'
    $running=Invoke-Docker -Parameters @('inspect','--format','{{.State.Running}}',$containers.worker)
    if ($running -ne 'true') { throw 'Container worker did not stay running' }
    Write-Output 'Container worker running. Development services continued on their existing host ports.'
} finally {
    foreach ($name in $containers.Values) { docker stop $name | Out-Null }
}
