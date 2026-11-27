$ErrorActionPreference = "Stop"

Write-Host "=== Taibu Desktop: Windows Toolchain Setup ===" -ForegroundColor Cyan

# Ensure winget is available
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Error "winget is required to auto-install Rust and Visual Studio Build Tools."
}

# Refresh PATH helper
function Refresh-SessionPath {
    $machinePath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [System.Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = "$userPath;$machinePath;$env:USERPROFILE\.cargo\bin"
}

Refresh-SessionPath

# 1. Check / Install Rustup
if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
    Write-Host "[1/2] Installing Rust (Rustlang.Rustup) via winget..." -ForegroundColor Yellow
    winget install --id Rustlang.Rustup -e --source winget --accept-package-agreements --accept-source-agreements --silent
    Refresh-SessionPath
    if (Get-Command rustup -ErrorAction SilentlyContinue) {
        rustup default stable-x86_64-pc-windows-msvc
    }
} else {
    Write-Host "[1/2] Rust/Cargo already installed: $(cargo --version)" -ForegroundColor Green
}

# 2. Check / Install Visual Studio 2022 Build Tools (VCTools)
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$hasVcTools = $false
if (Test-Path $vswhere) {
    $vcPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if ($vcPath) {
        $hasVcTools = $true
        Write-Host "[2/2] MSVC Build Tools already installed at: $vcPath" -ForegroundColor Green
    }
}

if (-not $hasVcTools) {
    Write-Host "[2/2] Installing Visual Studio 2022 Build Tools (VCTools) via winget..." -ForegroundColor Yellow
    winget install --id Microsoft.VisualStudio.2022.BuildTools -e --source winget --accept-package-agreements --accept-source-agreements --override "--wait --quiet --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
}

Refresh-SessionPath

Write-Host "=== Toolchain Verification ===" -ForegroundColor Cyan
if (Get-Command rustc -ErrorAction SilentlyContinue) { Write-Host "rustc: $(rustc --version)" } else { Write-Warning "rustc not on PATH yet (open a new terminal if just installed)." }
if (Get-Command cargo -ErrorAction SilentlyContinue) { Write-Host "cargo: $(cargo --version)" } else { Write-Warning "cargo not on PATH yet." }
if (Get-Command node -ErrorAction SilentlyContinue) { Write-Host "node: $(node --version)" }
if (Get-Command pnpm -ErrorAction SilentlyContinue) { Write-Host "pnpm: $(pnpm --version)" }
