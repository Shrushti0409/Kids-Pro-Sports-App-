$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$mobileRoot = Join-Path $projectRoot 'mobile'
$websiteRoot = 'C:\Users\coose\Desktop\Kids Pro Sports\Sport_project'
$statePath = Join-Path $mobileRoot '.expo\mobile-processes.json'

if (-not (Test-Path $statePath)) {
    Write-Host 'No script-owned mobile processes were recorded. No process was stopped.'
    return
}

$state = Get-Content $statePath -Raw | ConvertFrom-Json
$processes = @(
    @{ Id = [int]$state.metroPid; Kind = 'metro' },
    @{ Id = [int]$state.apiPid; Kind = 'api-listener' },
    @{ Id = [int]$state.apiParentPid; Kind = 'api-parent' }
)
$preserveState = $false

foreach ($entry in $processes) {
    $processId = $entry.Id
    if ($processId -le 0) { continue }
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
    if (-not $process) {
        Write-Host "$($entry.Kind): PID $processId is already stopped."
        continue
    }

    $commandLine = [string]$process.CommandLine
    $isExpectedProcess = if ($entry.Kind -eq 'metro') {
        $process.Name -eq 'node.exe' -and $commandLine -like "*$(Join-Path $mobileRoot 'node_modules\expo\bin\cli')*"
    } elseif ($entry.Kind -eq 'api-listener') {
        $process.Name -eq 'php.exe' -and $commandLine -like "*$websiteRoot*" -and $commandLine -match 'server\.php|artisan'
    } else {
        $process.Name -eq 'php.exe' -and $commandLine -like "*$(Join-Path $websiteRoot 'artisan')*" -and $commandLine -match 'artisan.*serve.*--port\s+8000'
    }
    if (-not $isExpectedProcess) {
        Write-Warning "$($entry.Kind): PID $processId no longer matches the recorded project process. It was left running."
        $preserveState = $true
        continue
    }

    Stop-Process -Id $processId
    Write-Host "Stopped script-owned $($entry.Kind) process PID $processId."
}

if ($preserveState) {
    Write-Warning "State file retained so remaining project processes can still be managed: $statePath"
} else {
    Remove-Item -LiteralPath $statePath -Force
    Write-Host 'Removed the mobile startup state file. No unrelated process was targeted.'
}
