<#
.SYNOPSIS
    Stages the minimal Hugging Face Spaces Docker bundle from backend/ml_service.
.EXAMPLE
    .\scripts\prepare_hf_space.ps1
    .\scripts\prepare_hf_space.ps1 -SpaceRepoUrl "https://huggingface.co/spaces/<user>/agrigani-ml"
#>
param(
    [string]$OutputDir = (Join-Path $env:TEMP "agrigani-ml-space"),
    [string]$SpaceRepoUrl = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$MlRoot = Join-Path $RepoRoot "backend\ml_service"

if ($SpaceRepoUrl) {
    if (Test-Path $OutputDir) {
        Remove-Item -Recurse -Force $OutputDir
    }
    git clone $SpaceRepoUrl $OutputDir
} else {
    New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
}

Copy-Item (Join-Path $MlRoot "Dockerfile") (Join-Path $OutputDir "Dockerfile") -Force
Copy-Item (Join-Path $MlRoot ".dockerignore") (Join-Path $OutputDir ".dockerignore") -Force
Copy-Item (Join-Path $MlRoot "requirements-inference.txt") (Join-Path $OutputDir "requirements-inference.txt") -Force
Copy-Item (Join-Path $MlRoot "HF_SPACE_README.md") (Join-Path $OutputDir "README.md") -Force

$AppDest = Join-Path $OutputDir "app"
if (Test-Path $AppDest) {
    Remove-Item -Recurse -Force $AppDest
}
Copy-Item -Recurse (Join-Path $MlRoot "app") $AppDest
Get-ChildItem -Path $AppDest -Recurse -Directory -Filter "__pycache__" -ErrorAction SilentlyContinue |
    Remove-Item -Recurse -Force

Write-Host "Staged Hugging Face Space bundle at: $OutputDir"
Get-ChildItem -Recurse $OutputDir | Where-Object { $_.FullName -notmatch '\\\.git\\' } |
    Select-Object -ExpandProperty FullName
Write-Host ""
Write-Host "Next:"
Write-Host "  cd `"$OutputDir`""
Write-Host "  git add ."
Write-Host "  git commit -m `"Deploy AgriGani YOLOv8 ML service`""
Write-Host "  git push"
