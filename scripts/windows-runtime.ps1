# Runtime discovery and Docker Desktop recovery shared by the Windows launcher
# and its regression tests. This file has no side effects when dot-sourced.

function Invoke-RuntimeProbe([string]$Executable, [string[]]$Arguments) {
    # Expected non-zero native exit codes must not become terminating errors,
    # even if the caller enabled PowerShell 7's native error preference.
    $PSNativeCommandUseErrorActionPreference = $false
    $ErrorActionPreference = "Continue"
    & $Executable @Arguments *> $null
    return ($LASTEXITCODE -eq 0)
}

function Get-DockerDesktopRoots {
    if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Programs/DockerDesktop" }
    if ($env:ProgramFiles) { Join-Path $env:ProgramFiles "Docker/Docker" }
    $docker = Get-Command docker -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($docker) {
        $root = Split-Path (Split-Path (Split-Path $docker.Source))
        if ($root) { $root }
    }
}

function Find-DockerDesktop {
    foreach ($root in (Get-DockerDesktopRoots | Select-Object -Unique)) {
        $desktop = Join-Path $root "Docker Desktop.exe"
        if (Test-Path -LiteralPath $desktop -PathType Leaf) { return $desktop }
    }
    return $null
}

function Update-ContainerPath {
    if ($env:OS -ne "Windows_NT") { return }
    # Retain process-local entries (including the portable Go and Node tools).
    $entries = @($env:Path -split ';')
    foreach ($root in (Get-DockerDesktopRoots | Select-Object -Unique)) {
        $bin = Join-Path $root "resources/bin"
        if (Test-Path -LiteralPath (Join-Path $bin "docker.exe") -PathType Leaf) {
            $entries += $bin
        }
    }
    $entries += ([Environment]::GetEnvironmentVariable("Path", "Machine") -split ';')
    $entries += ([Environment]::GetEnvironmentVariable("Path", "User") -split ';')
    $env:Path = ($entries | Where-Object { $_ } | Select-Object -Unique) -join ';'
}

function Get-ComposeCommands {
    foreach ($engine in @("docker", "podman")) {
        if ((Get-Command $engine -ErrorAction SilentlyContinue) -and
            (Invoke-RuntimeProbe $engine @("compose", "version"))) {
            "$engine compose"
        }
    }
}

function Get-ReadyComposeCommand {
    foreach ($compose in (Get-ComposeCommands)) {
        $engine = ($compose -split ' ')[0]
        if (Invoke-RuntimeProbe $engine @("info")) { return $compose }
    }
    return $null
}

function Invoke-DockerDesktopInstall {
    $PSNativeCommandUseErrorActionPreference = $false
    $ErrorActionPreference = "Continue"
    # Show the official installer so users can select per-user mode / WSL 2.
    # WinGet verifies the installer hash; never download unverified executables.
    & winget install --exact --id Docker.DockerDesktop --source winget --interactive --accept-source-agreements --accept-package-agreements | Out-Host
    return $LASTEXITCODE
}

function Start-DockerDesktop([string]$Path) {
    Write-Host "  -> Starting Docker Desktop..." -ForegroundColor Cyan
    Start-Process -FilePath $Path | Out-Null
}

function Initialize-ContainerRuntime {
    Update-ContainerPath
    $ready = Get-ReadyComposeCommand
    if ($ready) { return $ready }

    $desktop = Find-DockerDesktop
    $docker = Get-Command docker -ErrorAction SilentlyContinue
    $podman = Get-Command podman -ErrorAction SilentlyContinue
    if (-not $desktop -and -not $docker -and -not $podman) {
        if ($env:OS -ne "Windows_NT") {
            throw "No usable Docker or Podman engine. Install one or use -ExternalDatabase with an existing PostgreSQL server."
        }
        if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
            throw "WinGet is unavailable. Install Docker Desktop from https://docs.docker.com/desktop/setup/install/windows-install/ (per-user mode recommended), or use -ExternalDatabase."
        }
        Write-Host "  -> Installing Docker Desktop. Choose per-user mode when available." -ForegroundColor Cyan
        $installExit = Invoke-DockerDesktopInstall
        Update-ContainerPath
        if ($installExit -ne 0) {
            if ($installExit -in @(1641, 3010)) {
                throw "Docker Desktop installer requests a restart (exit $installExit). Restart Windows, start Docker Desktop, then rerun .\run.ps1."
            }
            throw "Docker Desktop installation failed (WinGet exit $installExit). No successful installation was confirmed. Run 'winget --open-logs' to inspect the installer log. Check WSL 2 (wsl --status; wsl --update), then install Docker Desktop in per-user mode from https://docs.docker.com/desktop/setup/install/windows-install/ using your normal Windows account, or use -ExternalDatabase. No Trestle database has been changed."
        }
        $ready = Get-ReadyComposeCommand
        if ($ready) { return $ready }
        $desktop = Find-DockerDesktop
        if (-not $desktop -and -not (Get-Command docker -ErrorAction SilentlyContinue)) {
            throw "WinGet reported success, but Docker Desktop and its CLI are not discoverable. Open a new PowerShell after installation; if the installer requests a restart, restart Windows. See https://docs.docker.com/desktop/setup/install/windows-install/."
        }
    }

    if ($desktop -and $env:OS -eq "Windows_NT") {
        Start-DockerDesktop $desktop
        Write-Host "  -> Waiting for Docker Desktop. Finish any first-run prompts in its window." -ForegroundColor Cyan
        for ($i = 0; $i -lt 90; $i++) {
            $ready = Get-ReadyComposeCommand
            if ($ready) { return $ready }
            Start-Sleep -Seconds 2
        }
        throw "Docker Desktop did not become ready in 3 minutes. Open Docker Desktop as your normal Windows user, finish its first-run prompts, check the WSL 2 backend and Linux containers, then rerun .\run.ps1. Alternatively use -ExternalDatabase."
    }
    if ($podman) {
        throw "Podman is installed but its engine/Compose is not ready. Run 'podman machine start' on Windows if needed, verify 'podman compose version' and 'podman info', then retry; or use -ExternalDatabase."
    }
    throw "Docker is installed but its engine/Compose is not ready. Start your container engine and verify 'docker info' and 'docker compose version', then retry; or use -ExternalDatabase."
}
