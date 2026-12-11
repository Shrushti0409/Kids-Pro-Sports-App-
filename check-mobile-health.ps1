$ErrorActionPreference = 'Continue'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$mobileRoot = Join-Path $projectRoot 'mobile'
$websiteRoot = 'C:\Users\coose\Desktop\Kids Pro Sports\Sport_project'
$failed = $false

function Write-Check([string]$Name, [bool]$Passed, [string]$Detail) {
    $label = if ($Passed) { 'PASS' } else { 'FAIL' }
    Write-Host "[$label] $Name - $Detail"
    if (-not $Passed) { $script:failed = $true }
}

function Test-Endpoint([string]$Uri, [int]$ExpectedStatus) {
    try {
        $response = Invoke-WebRequest -Uri $Uri -Headers @{ Accept = 'application/json' } -UseBasicParsing -TimeoutSec 5
        return $response.StatusCode -eq $ExpectedStatus
    } catch {
        $status = 0
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        return $status -eq $ExpectedStatus
    }
}

$node = Get-Command node.exe -ErrorAction SilentlyContinue
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
Write-Check 'Node.js' ([bool]$node) $(if ($node) { $node.Source } else { 'node.exe is missing from PATH' })
Write-Check 'npm' ([bool]$npm) $(if ($npm) { $npm.Source } else { 'npm.cmd is missing from PATH' })

$apiListener = @(Get-NetTCPConnection -State Listen -LocalPort 8000 -ErrorAction SilentlyContinue)
$metroListener = @(Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue)
$mysqlListener = @(Get-NetTCPConnection -State Listen -LocalPort 3307 -ErrorAction SilentlyContinue)
$expoProcesses = @(Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*$mobileRoot*" -and $_.CommandLine -match 'expo.*(start|cli)|expo\\bin\\cli'
})
Write-Check 'Laravel API listener' ($apiListener.Count -gt 0) $(if ($apiListener.Count) { "TCP 8000 on $($apiListener[0].LocalAddress)" } else { 'Nothing is listening on TCP 8000' })
if ($apiListener.Count -gt 0) {
    $apiOwners = @($apiListener | ForEach-Object {
        Get-CimInstance Win32_Process -Filter "ProcessId = $($_.OwningProcess)" -ErrorAction SilentlyContinue
    })
    $canonicalApiOwner = @($apiOwners | Where-Object {
        $_.Name -eq 'php.exe' -and $_.CommandLine -like "*$websiteRoot*"
    }).Count -gt 0
    $networkReachableListener = @($apiListener | Where-Object { $_.LocalAddress -in @('0.0.0.0', '::') }).Count -gt 0
} else {
    $canonicalApiOwner = $false
    $networkReachableListener = $false
}
Write-Check 'Canonical Laravel listener' $canonicalApiOwner 'Port 8000 owner command line points to the canonical website project'
Write-Check 'LAN-bound API listener' $networkReachableListener 'At least one port-8000 listener is bound beyond loopback'
Write-Check 'Expo Metro listener' ($metroListener.Count -gt 0) $(if ($metroListener.Count) { "TCP 8080 on $($metroListener[0].LocalAddress)" } elseif ($expoProcesses.Count -gt 0) { "Expo CLI process exists without a port-8080 listener (PID $((@($expoProcesses | ForEach-Object { $_.ProcessId })) -join ', '))" } else { 'Nothing is listening on TCP 8080' })
Write-Check 'MySQL listener' ($mysqlListener.Count -gt 0) $(if ($mysqlListener.Count) { 'TCP 3307 is listening locally' } else { 'Nothing is listening on TCP 3307' })

$apiOkay = Test-Endpoint 'http://127.0.0.1:8000/api/v1/public/sports' 200
Write-Check 'Canonical API read probe' $apiOkay 'GET /api/v1/public/sports (read-only)'
$meUnauthorized = Test-Endpoint 'http://127.0.0.1:8000/api/v1/me' 401
Write-Check 'Sanctum auth guard' $meUnauthorized 'GET /api/v1/me without a token returns 401'

$metroOkay = $false
try {
    $metroResponse = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/status' -UseBasicParsing -TimeoutSec 3
    $metroContent = if ($metroResponse.Content -is [byte[]]) {
        [System.Text.Encoding]::UTF8.GetString($metroResponse.Content)
    } else {
        [string]$metroResponse.Content
    }
    $metroOkay = $metroResponse.StatusCode -eq 200 -and $metroContent.Trim() -eq 'packager-status:running'
} catch {}
Write-Check 'Metro status' $metroOkay 'GET /status reports packager-status:running'

$appJsonPath = Join-Path $mobileRoot 'app.json'
try {
    $appConfig = Get-Content $appJsonPath -Raw | ConvertFrom-Json
    $configOkay = $appConfig.expo.slug -eq 'kids-pro-sports-academy'
} catch { $configOkay = $false }
Write-Check 'Expo app config' $configOkay 'app.json parses and has the expected slug'

$dependenciesOkay = (Test-Path (Join-Path $mobileRoot 'node_modules\expo\package.json')) -and
    (Test-Path (Join-Path $mobileRoot 'node_modules\expo-device\package.json'))
Write-Check 'Mobile dependencies' $dependenciesOkay 'Expo and expo-device are installed'

if (Test-Path (Join-Path $websiteRoot 'artisan')) {
    Push-Location $websiteRoot
    try {
        $php = Get-Command php.exe -ErrorAction SilentlyContinue
        if ($php) {
            & $php.Source artisan migrate:status --database=mysql --no-ansi *> $null
            $databaseOkay = $LASTEXITCODE -eq 0
        } else {
            $databaseOkay = $false
        }
    } finally {
        Pop-Location
    }
} else {
    $databaseOkay = $false
}
Write-Check 'Canonical MySQL configuration' $databaseOkay 'Read-only Laravel migration status using DB_CONNECTION=mysql; credentials were not printed'

if ($node -and (Test-Path (Join-Path $mobileRoot 'node_modules\expo\bin\cli'))) {
    Push-Location $mobileRoot
    try {
        & $node.Source '.\node_modules\expo\bin\cli' config --type public --json *> $null
        $expoConfigOkay = $LASTEXITCODE -eq 0
        & $npm.Source run test:api-config
        $resolverOkay = $LASTEXITCODE -eq 0
    } finally {
        Pop-Location
    }
} else {
    $expoConfigOkay = $false
    $resolverOkay = $false
}
Write-Check 'Expo resolved config' $expoConfigOkay 'Expo CLI resolves the public app configuration'
Write-Check 'API URL resolver tests' $resolverOkay 'node --test validates web, emulator, physical-device and invalid-config cases'

if ($failed) {
    Write-Host 'One or more checks failed. The script did not change ports, firewall rules, database settings, or business data.'
    exit 1
}

Write-Host 'All local health checks passed. Physical phone reachability still requires a phone on the same Wi-Fi and a suitable firewall rule.'
