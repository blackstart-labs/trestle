# Exercise orchestration without installing software or touching an actual DB.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
. (Join-Path $root "scripts/windows-runtime.ps1")

function Assert-Equal($Actual, $Expected, [string]$Label) {
    if ($Actual -ne $Expected) { throw "${Label}: expected '$Expected', got '$Actual'" }
}
function Assert-True($Actual, [string]$Label) {
    if (-not $Actual) { throw "${Label}: assertion failed" }
}
function Assert-Failure([scriptblock]$Action, [string]$Pattern) {
    $caught = $null
    try { & $Action | Out-Null } catch { $caught = $_ }
    if (-not $caught -or $caught.Exception.Message -notmatch $Pattern) {
        throw "Expected error matching '$Pattern'; got '$caught'"
    }
}

# Syntax validation includes the actual launcher, for both PowerShell versions.
foreach ($file in @("run.ps1", "scripts/windows-runtime.ps1")) {
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $root $file), [ref]$tokens, [ref]$errors)
    if ($errors.Count -ne 0) { throw ($errors | Out-String) }
}

# Real PATH refresh: simulate a per-user Docker installation outside PATH.
$oldPath = $env:Path
$oldLocal = $env:LOCALAPPDATA
$tmp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
try {
    $env:LOCALAPPDATA = $tmp
    $env:Path = "C:\trestle\.tools\go\bin;C:\trestle\.tools\node"
    $desktopDir = Join-Path $tmp "Programs/DockerDesktop"
    New-Item -ItemType Directory -Path (Join-Path $desktopDir "resources/bin") -Force | Out-Null
    New-Item -ItemType File -Path (Join-Path $desktopDir "Docker Desktop.exe") | Out-Null
    New-Item -ItemType File -Path (Join-Path $desktopDir "resources/bin/docker.exe") | Out-Null
    Assert-Equal (Find-DockerDesktop) (Join-Path $desktopDir "Docker Desktop.exe") "per-user Desktop discovery"
    Update-ContainerPath
    Assert-True ($env:Path -like "C:\trestle\.tools\go\bin;C:\trestle\.tools\node;*") "portable Go/Node PATH preserved"
    Assert-True (($env:Path -split ';') -contains (Join-Path $desktopDir "resources/bin")) "per-user CLI added"
} finally {
    $env:Path = $oldPath
    $env:LOCALAPPDATA = $oldLocal
    Remove-Item -LiteralPath $tmp -Recurse -Force
}

# Native probes must tolerate expected nonzero exit codes.
$PSNativeCommandUseErrorActionPreference = $true
Assert-Equal (Invoke-RuntimeProbe "cmd.exe" @("/c", "exit", "5")) $false "native exit 5 is a failed probe"
Assert-Equal (Invoke-RuntimeProbe "cmd.exe" @("/c", "exit", "0")) $true "native exit 0 is a successful probe"

# Mock at runtime boundary; never run WinGet, Docker Desktop, or Podman.
function Get-Command {
    param([string]$Name, $ErrorAction, $CommandType)
    if ($Name -eq "winget" -and $script:wingetAvailable) { return "winget" }
    if ($Name -eq "docker" -and $script:dockerAvailable) { return "docker" }
    if ($Name -eq "podman" -and $script:podmanAvailable) { return "podman" }
}
function Invoke-RuntimeProbe([string]$Executable, [string[]]$Arguments) {
    if ($Arguments[0] -eq "compose") { return $true }
    if ($Executable -eq "docker") { return $script:dockerReady }
    return $script:podmanReady
}
function Find-DockerDesktop { if ($script:desktopAvailable) { return "fake-desktop.exe" } }
function Update-ContainerPath { $script:refreshes++ }
function Invoke-DockerDesktopInstall {
    $script:installs++
    if ($script:installExit -eq 0 -and $script:installAddsDesktop) {
        $script:desktopAvailable = $true
        $script:dockerAvailable = $true
    }
    return $script:installExit
}
function Start-DockerDesktop([string]$Path) { $script:starts++ }
function Start-Sleep { param($Seconds); $script:sleeps++; if ($script:readyAfterStart -and $script:starts) { $script:dockerReady = $true } }

function Reset-Test {
    $script:wingetAvailable = $true
    $script:dockerAvailable = $false
    $script:dockerReady = $false
    $script:podmanAvailable = $false
    $script:podmanReady = $false
    $script:desktopAvailable = $false
    $script:installExit = 5
    $script:installAddsDesktop = $false
    $script:readyAfterStart = $false
    $script:installs = 0
    $script:starts = 0
    $script:refreshes = 0
    $script:sleeps = 0
}

Reset-Test
Assert-Failure { Initialize-ContainerRuntime } 'installation failed.*WinGet exit 5'
Assert-Equal $script:installs 1 "installer called once"
Assert-Equal $script:starts 0 "failed install is never launched"

Reset-Test
$script:installExit = 3010
Assert-Failure { Initialize-ContainerRuntime } 'requests a restart'
Assert-Equal $script:starts 0 "restart-required installation not launched"

Reset-Test
$script:installExit = 0
Assert-Failure { Initialize-ContainerRuntime } 'reported success.*not discoverable'

Reset-Test
$script:installExit = 0
$script:installAddsDesktop = $true
$script:readyAfterStart = $true
Assert-Equal (Initialize-ContainerRuntime) "docker compose" "successful install starts Docker"
Assert-Equal $script:starts 1 "start Desktop"
Assert-Equal $script:refreshes 2 "PATH refreshed after install"

Reset-Test
$script:dockerAvailable = $true
$script:dockerReady = $true
Assert-Equal (Initialize-ContainerRuntime) "docker compose" "reuse running Docker"
Assert-Equal $script:installs 0 "no unnecessary installs"

Reset-Test
$script:dockerAvailable = $true
$script:podmanAvailable = $true
$script:podmanReady = $true
Assert-Equal (Initialize-ContainerRuntime) "podman compose" "prefer ready Podman over stopped Docker"
Assert-Equal $script:installs 0 "no unnecessary installs with Podman"

Reset-Test
$script:desktopAvailable = $true
$script:dockerAvailable = $true
$script:readyAfterStart = $true
Assert-Equal (Initialize-ContainerRuntime) "docker compose" "start existing Desktop"
Assert-Equal $script:installs 0 "existing Desktop not reinstalled"

Reset-Test
$script:desktopAvailable = $true
$script:dockerAvailable = $true
Assert-Failure { Initialize-ContainerRuntime } 'did not become ready'
Assert-Equal $script:sleeps 90 "bounded readiness wait"

Reset-Test
$script:podmanAvailable = $true
Assert-Failure { Initialize-ContainerRuntime } 'Podman is installed'
Assert-Equal $script:installs 0 "broken Podman not silently swapped"

Reset-Test
$script:wingetAvailable = $false
Assert-Failure { Initialize-ContainerRuntime } 'WinGet is unavailable'
Write-Host "Windows runtime regression checks passed."

# Run the real launcher in a temporary checkout using fake Go/Node/npm.
# Its runtime module is a tripwire: selecting external DB must never call it.
Remove-Item Function:Get-Command
$working = Get-Location
$oldDb = $env:DATABASE_URL
$oldBootstrap = $env:TRESTLE_BOOTSTRAP_PASSWORD
$oldBind = $env:TRESTLE_BIND_ADDR
$fixture = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
try {
    New-Item -ItemType Directory -Force -Path "$fixture/scripts", "$fixture/web/src", "$fixture/web/dist", "$fixture/web/node_modules/vite" | Out-Null
    Copy-Item (Join-Path $root "run.ps1") "$fixture/run.ps1"
    Set-Content "$fixture/scripts/windows-runtime.ps1" 'function Initialize-ContainerRuntime { throw "Unexpected container initialization" }'
    Set-Content "$fixture/go.mod" 'go 1.27.5'
    Set-Content "$fixture/web/package.json" '{}'
    Set-Content "$fixture/web/package-lock.json" '{}'
    Set-Content "$fixture/web/dist/index.html" '<html></html>'
    Copy-Item "$fixture/web/package.json" "$fixture/web/node_modules/.trestle-package.json"
    Copy-Item "$fixture/web/package-lock.json" "$fixture/web/node_modules/.trestle-package-lock.json"
    $url = 'postgres://dedicated:example%40password@127.0.0.1:5439/dedicated'
    Set-Content "$fixture/.env" @("DATABASE_URL=$url", "POSTGRES_PASSWORD=keep-me", "POSTGRES_PORT=5439", "CUSTOM_SETTING=keep-me")
    function go {
        $global:LASTEXITCODE = 0
        if ($args[0] -eq 'env') { 'go1.27.5'; return }
        Assert-Equal $env:DATABASE_URL $url "external connection URL retained during Go commands"
        if ($args[-1] -eq 'migrate') { $global:TrestleTestMigrationCount++ }
    }
    function node { $global:LASTEXITCODE = 0; 'v24.22.0' }
    function npm {
        $global:LASTEXITCODE = 0
        if ($args[0] -eq '--version') { '11.19.1'; return }
        throw "Unexpected frontend rebuild"
    }
    $global:TrestleTestMigrationCount = 0
    & "$fixture/run.ps1" -ExternalDatabase
    $contents = Get-Content "$fixture/.env" -Raw
    Assert-True ($contents.Contains("DATABASE_URL=$url")) "database URL persisted unmodified"
    Assert-True ($contents.Contains('POSTGRES_PASSWORD=keep-me')) "database password preserved"
    Assert-True ($contents.Contains('POSTGRES_PORT=5439')) "database port preserved"
    Assert-True ($contents.Contains('CUSTOM_SETTING=keep-me')) "unmanaged setting preserved"
    Assert-True ($contents.Contains('TRESTLE_RUNNER_EXTERNAL_DATABASE=true')) "external DB selection persisted"
    & "$fixture/run.ps1"
    Assert-Equal $global:TrestleTestMigrationCount 2 "subsequent launch still uses external DB"
} finally {
    Set-Location $working
    $env:DATABASE_URL = $oldDb
    $env:TRESTLE_BOOTSTRAP_PASSWORD = $oldBootstrap
    $env:TRESTLE_BIND_ADDR = $oldBind
    Remove-Variable TrestleTestMigrationCount -Scope Global -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $fixture -Recurse -Force
}
Write-Host "External database regression checks passed."
