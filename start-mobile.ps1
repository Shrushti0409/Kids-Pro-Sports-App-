[CmdletBinding()]
param(
    [switch]$ClearCache
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$mobileRoot = Join-Path $projectRoot 'mobile'
$websiteRoot = 'C:\Users\coose\Desktop\Kids Pro Sports\Sport_project'
$runtimeRoot = Join-Path $mobileRoot '.expo'
$statePath = Join-Path $runtimeRoot 'mobile-processes.json'
$phpLog = Join-Path $runtimeRoot 'canonical-api.log'
$phpErrorLog = Join-Path $runtimeRoot 'canonical-api-error.log'
$metroLog = Join-Path $runtimeRoot 'metro.log'
$metroErrorLog = Join-Path $runtimeRoot 'metro-error.log'

function Get-PortListener([int]$Port) {
    @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

function Test-ApiHealth {
    try {
        $response = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/v1/public/sports' -Headers @{ Accept = 'application/json' } -UseBasicParsing -TimeoutSec 5
        return $response.StatusCode -eq 200 -and $response.Headers['Content-Type'] -match 'application/json'
    } catch {
        return $false
    }
}

function Test-MetroHealth {
    try {
        $response = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/status' -UseBasicParsing -TimeoutSec 3
        $content = if ($response.Content -is [byte[]]) {
            [System.Text.Encoding]::UTF8.GetString($response.Content)
        } else {
            [string]$response.Content
        }
        return $response.StatusCode -eq 200 -and $content.Trim() -eq 'packager-status:running'
    } catch {
        return $false
    }
}

function Get-LanIPv4 {
    $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
        Sort-Object RouteMetric, InterfaceMetric |
        Select-Object -First 1
    if (-not $route) {
        throw 'No active IPv4 default route was found. Connect this computer to the trusted Wi-Fi/LAN first.'
    }

    $address = Get-NetIPAddress -InterfaceIndex $route.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.AddressState -eq 'Preferred' -and $_.IPAddress -notmatch '^(127\.|169\.254\.)' } |
        Select-Object -First 1
    if (-not $address) {
        throw 'Could not determine the current LAN IPv4 address from the active network interface.'
    }
    return $address.IPAddress
}

function Get-ProcessDetails([int]$ProcessId) {
    Get-CimInstance Win32_Process -Filter "ProcessId = $ProcessId" -ErrorAction SilentlyContinue
}

if (-not (Test-Path (Join-Path $mobileRoot 'package.json'))) {
    throw "Mobile project was not found at $mobileRoot."
}
if (-not (Test-Path (Join-Path $mobileRoot 'node_modules\expo\package.json'))) {
    throw 'Mobile dependencies are missing. Run npm install from the mobile folder first.'
}
if (-not (Test-Path (Join-Path $mobileRoot 'node_modules\expo-device\package.json'))) {
    throw 'expo-device is missing. Run npx expo install expo-device from the mobile folder.'
}
if (-not (Test-Path (Join-Path $websiteRoot 'artisan'))) {
    throw "Canonical Laravel backend was not found at $websiteRoot."
}
New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null

$node = (Get-Command node.exe -ErrorAction Stop).Source
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$php = (Get-Command php.exe -ErrorAction Stop).Source
$expoCli = Join-Path $mobileRoot 'node_modules\expo\bin\cli'
if (-not (Test-Path $expoCli)) {
    throw 'Expo CLI entry point is missing. Restore the mobile npm dependencies.'
}

Push-Location $mobileRoot
try {
    $expoConfigText = & $node $expoCli config --type public --json
    if ($LASTEXITCODE -ne 0) {
        throw 'Expo configuration validation failed.'
    }
    $expoConfig = ($expoConfigText -join "`n") | ConvertFrom-Json
    if ($expoConfig.slug -ne 'kids-pro-sports-academy') {
        throw "Unexpected Expo project slug '$($expoConfig.slug)'."
    }
} finally {
    Pop-Location
}

$lanIp = Get-LanIPv4
$mysqlReachable = Test-NetConnection -ComputerName 127.0.0.1 -Port 3307 -InformationLevel Quiet
if (-not $mysqlReachable) {
    throw 'The canonical MySQL server is not reachable at 127.0.0.1:3307. No database settings were changed.'
}

Push-Location $websiteRoot
try {
    $routeJson = & $php artisan route:list --path=api/v1/mobile --json
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not inspect the canonical backend mobile routes.'
    }
    $mobileRoutes = ($routeJson -join "`n") | ConvertFrom-Json
    if (-not ($mobileRoutes | Where-Object { $_.uri -eq 'api/v1/mobile/login' })) {
        throw 'Canonical backend is missing POST /api/v1/mobile/login.'
    }
    $databaseStatus = & $php artisan migrate:status --database=mysql --no-ansi *> $null
    if ($LASTEXITCODE -ne 0) {
        throw 'The canonical backend could not verify its configured MySQL connection. Credentials were not displayed or changed.'
    }
} finally {
    Pop-Location
}

$state = [pscustomobject]@{ apiPid = 0; apiParentPid = 0; metroPid = 0 }
if (Test-Path $statePath) {
    try {
        $savedState = Get-Content $statePath -Raw | ConvertFrom-Json
        $state.apiPid = [int]$savedState.apiPid
        if ($savedState.PSObject.Properties.Name -contains 'apiParentPid') {
            $state.apiParentPid = [int]$savedState.apiParentPid
        }
        $state.metroPid = [int]$savedState.metroPid
    } catch {
        throw "The startup state file is invalid: $statePath. Inspect it before removing it."
    }
}

$apiListeners = Get-PortListener 8000
if ($apiListeners.Count -gt 0) {
    if (-not (Test-ApiHealth)) {
        $owner = Get-ProcessDetails ([int]$apiListeners[0].OwningProcess)
        $ownerName = if ($owner) { $owner.Name } else { 'unknown process' }
        throw "Port 8000 is occupied by PID $($apiListeners[0].OwningProcess) ($ownerName), but it did not answer the canonical API health check. No process was stopped. Free port 8000 or start the canonical backend there."
    }
    if (-not ($apiListeners | Where-Object { $_.LocalAddress -in @('0.0.0.0', '::') })) {
        throw 'The canonical API responds locally but is bound only to loopback. Restart it with --host 0.0.0.0 --port 8000 for phone access.'
    }
    if ($state.apiPid -ne [int]$apiListeners[0].OwningProcess) {
        $state.apiPid = 0
        $state.apiParentPid = 0
    }
} else {
    Push-Location $websiteRoot
    try {
        $artisan = Join-Path $websiteRoot 'artisan'
        $apiProcess = Start-Process -FilePath $php -ArgumentList @("`"$artisan`"", 'serve', '--host', '0.0.0.0', '--port', '8000') -WorkingDirectory $websiteRoot -PassThru -WindowStyle Hidden -RedirectStandardOutput $phpLog -RedirectStandardError $phpErrorLog
        $state.apiParentPid = $apiProcess.Id
    } finally {
        Pop-Location
    }

    $apiReady = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        Start-Sleep -Milliseconds 500
        if ((Get-PortListener 8000).Count -gt 0 -and (Test-ApiHealth)) {
            $apiReady = $true
            break
        }
    }
    if (-not $apiReady) {
        if (Get-ProcessDetails $apiProcess.Id) {
            Stop-Process -Id $apiProcess.Id
        }
        throw "Canonical API did not become healthy on port 8000. Review $phpLog and $phpErrorLog; no data was written."
    }
    $apiListeners = Get-PortListener 8000
    $state.apiPid = if ($apiListeners.Count -gt 0) { [int]$apiListeners[0].OwningProcess } else { 0 }
    $state | ConvertTo-Json | Set-Content -Path $statePath -Encoding UTF8
}

$metroListeners = Get-PortListener 8080
if ($metroListeners.Count -gt 0) {
    if (-not (Test-MetroHealth)) {
        $owner = Get-ProcessDetails ([int]$metroListeners[0].OwningProcess)
        $ownerName = if ($owner) { $owner.Name } else { 'unknown process' }
        throw "Port 8080 is occupied by PID $($metroListeners[0].OwningProcess) ($ownerName), but it is not a healthy Metro server. No process was stopped and the port was not changed."
    }

    $metroPid = [int]$metroListeners[0].OwningProcess
    $metroProcess = Get-ProcessDetails $metroPid
    $metroCommand = if ($metroProcess) { [string]$metroProcess.CommandLine } else { '' }
    $knownMetro = $state.metroPid -eq $metroPid -and $metroCommand -like "*$expoCli*"
    if (-not $knownMetro) {
        if ($metroProcess.Name -ne 'node.exe' -or $metroCommand -notmatch 'expo.*(start|cli)|expo\\bin\\cli') {
            throw "A healthy service is using port 8080, but it is not a verifiable Expo process. PID $metroPid was left untouched."
        }
        Write-Host "Expo Metro is already healthy on port 8080 (PID $metroPid). Confirm it belongs to this project before reusing it."
        $reuse = Read-Host 'Reuse this Metro process? [y/N]'
        if ($reuse -notmatch '^(y|yes)$') {
            throw 'Port 8080 is occupied. Stop the correct existing Expo project manually; this script will not kill it or choose another port.'
        }
    }
    if ($knownMetro) {
        Write-Host "Reusing this script's healthy Metro process (PID $metroPid)."
    } else {
        Write-Host "Reusing the confirmed Expo Metro process (PID $metroPid); it will not be stopped by stop-mobile.ps1."
    }
    $state.metroPid = if ($knownMetro) { $metroPid } else { 0 }
} else {
    $existingExpoProcesses = @(Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue | Where-Object {
        $_.CommandLine -like "*$mobileRoot*" -and $_.CommandLine -match 'expo.*(start|cli)|expo\\bin\\cli'
    })
    if ($existingExpoProcesses.Count -gt 0) {
        $processIds = ($existingExpoProcesses | ForEach-Object { $_.ProcessId }) -join ', '
        throw "Expo process(es) for this mobile project already exist (PID $processIds), but port 8080 has no healthy listener. Inspect the specific process and logs before restarting; no duplicate Metro process was started."
    }

    $metroArguments = @("`"$expoCli`"", 'start', '--lan', '--port', '8080')
    if ($ClearCache) { $metroArguments += '--clear' }
    $metroProcess = Start-Process -FilePath $node -ArgumentList $metroArguments -WorkingDirectory $mobileRoot -PassThru -WindowStyle Hidden -RedirectStandardOutput $metroLog -RedirectStandardError $metroErrorLog

    $metroReady = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        Start-Sleep -Milliseconds 500
        if (Test-MetroHealth) {
            $metroReady = $true
            break
        }
    }
    if (-not $metroReady) {
        if (Get-ProcessDetails $metroProcess.Id) {
            Stop-Process -Id $metroProcess.Id
        }
        throw "Expo Metro did not become healthy on port 8080. Review $metroLog and $metroErrorLog."
    }
    $metroListeners = Get-PortListener 8080
    $state.metroPid = if ($metroListeners.Count -gt 0) { [int]$metroListeners[0].OwningProcess } else { $metroProcess.Id }
}

$state | ConvertTo-Json | Set-Content -Path $statePath -Encoding UTF8

$envLine = Get-Content (Join-Path $mobileRoot '.env') -ErrorAction SilentlyContinue |
    Where-Object { $_ -match '^EXPO_PUBLIC_API_BASE_URL=' } |
    Select-Object -First 1
$configuredApiUrl = if ($envLine) { ($envLine -replace '^EXPO_PUBLIC_API_BASE_URL=', '').Trim() } else { '' }
$apiUrl = if ($configuredApiUrl) { $configuredApiUrl.TrimEnd('/') } else { "http://${lanIp}:8000" }
if ($apiUrl -notmatch '/api/v1$') { $apiUrl = "$apiUrl/api/v1" }

Write-Host ''
Write-Host "Expo project: $($expoConfig.name) ($($expoConfig.slug))"
Write-Host "Expo Go / Metro: exp://${lanIp}:8080"
Write-Host "Metro health: http://127.0.0.1:8080/status"
Write-Host "Canonical mobile API: $apiUrl"
Write-Host 'Database: Laravel -> MySQL 127.0.0.1:3307 (never accessed by the phone).'
Write-Host 'Physical Android devices need TCP 8000 and 8080 allowed on the trusted private LAN.'
Write-Host "Logs: $phpLog ; $phpErrorLog ; $metroLog ; $metroErrorLog"
