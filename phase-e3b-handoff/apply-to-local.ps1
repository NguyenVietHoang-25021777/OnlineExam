<#
.SYNOPSIS
  Safe Phase E.3B Handoff Applier & SHA-256 Verifier for D:\PROJECT\OnlineExam (Windows PowerShell).
.DESCRIPTION
  Verifies SHA-256 integrity of all 15 Phase E.3B files against manifest.sha256,
  backs up existing target files in D:\PROJECT\OnlineExam, applies the 15 files,
  and re-verifies every destination file's SHA-256 hash.
  Does NOT deploy, does NOT commit/push, and does NOT touch Firebase Production.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\phase-e3b-handoff\apply-to-local.ps1 -TargetRepo "D:\PROJECT\OnlineExam"
#>
param(
  [string]$TargetRepo = "D:\PROJECT\OnlineExam",
  [string]$ZipPath = (Join-Path $PSScriptRoot "phase-e3b-15-files.zip"),
  [string]$ManifestPath = (Join-Path $PSScriptRoot "manifest.sha256"),
  [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $TargetRepo)) {
  throw "Target repository not found: $TargetRepo"
}
if (-not (Test-Path -LiteralPath $ZipPath)) {
  throw "Handoff archive not found: $ZipPath"
}
if (-not (Test-Path -LiteralPath $ManifestPath)) {
  throw "SHA-256 manifest not found: $ManifestPath"
}

$entries = @()
foreach ($line in (Get-Content -LiteralPath $ManifestPath)) {
  $trimmed = $line.Trim()
  if (-not $trimmed) { continue }
  if ($trimmed -match '^([0-9a-fA-F]{64})\s+(.+)$') {
    $entries += [PSCustomObject]@{
      ExpectedHash = $Matches[1].ToLowerInvariant()
      RelativePath = $Matches[2].Trim()
    }
  } else {
    throw "Invalid manifest line: $line"
  }
}

if ($entries.Count -ne 15) {
  throw "Expected 15 files in manifest, found $($entries.Count)."
}

$stagingDir = Join-Path ([System.IO.Path]::GetTempPath()) ("phase-e3b-staging-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $stagingDir | Out-Null

try {
  Write-Host "[1/4] Extracting $ZipPath to staging folder..."
  Expand-Archive -LiteralPath $ZipPath -DestinationPath $stagingDir -Force

  Write-Host "[2/4] Verifying SHA-256 of all 15 staged files..."
  foreach ($entry in $entries) {
    $srcPath = Join-Path $stagingDir ($entry.RelativePath -replace '/', '\')
    if (-not (Test-Path -LiteralPath $srcPath)) {
      throw "Missing file in ZIP: $($entry.RelativePath)"
    }
    $actualHash = (Get-FileHash -LiteralPath $srcPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $entry.ExpectedHash) {
      throw "SHA-256 mismatch in staged file $($entry.RelativePath): expected $($entry.ExpectedHash), got $actualHash"
    }
  }
  Write-Host "      All 15 staged files PASSED SHA-256 verification."

  if ($DryRun) {
    Write-Host "[DryRun] Verification complete. No files written to $TargetRepo."
    return
  }

  $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
  $backupDir = Join-Path $TargetRepo ".phase-e3b-backup-$timestamp"
  New-Item -ItemType Directory -Path $backupDir | Out-Null

  Write-Host "[3/4] Backing up existing files to $backupDir and applying 15 files..."
  foreach ($entry in $entries) {
    $relWin = $entry.RelativePath -replace '/', '\'
    $srcPath = Join-Path $stagingDir $relWin
    $dstPath = Join-Path $TargetRepo $relWin
    $dstParent = Split-Path -Parent $dstPath

    if (Test-Path -LiteralPath $dstPath) {
      $bakPath = Join-Path $backupDir $relWin
      $bakParent = Split-Path -Parent $bakPath
      if (-not (Test-Path -LiteralPath $bakParent)) {
        New-Item -ItemType Directory -Path $bakParent -Force | Out-Null
      }
      Copy-Item -LiteralPath $dstPath -Destination $bakPath -Force
    }

    if (-not (Test-Path -LiteralPath $dstParent)) {
      New-Item -ItemType Directory -Path $dstParent -Force | Out-Null
    }
    Copy-Item -LiteralPath $srcPath -Destination $dstPath -Force
  }

  Write-Host "[4/4] Re-verifying SHA-256 of all 15 destination files in $TargetRepo..."
  foreach ($entry in $entries) {
    $dstPath = Join-Path $TargetRepo ($entry.RelativePath -replace '/', '\')
    $actualHash = (Get-FileHash -LiteralPath $dstPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $entry.ExpectedHash) {
      throw "Post-copy SHA-256 mismatch for $($entry.RelativePath): expected $($entry.ExpectedHash), got $actualHash"
    }
  }

  Write-Host ""
  Write-Host "SUCCESS: Applied and verified 15/15 Phase E.3B files into $TargetRepo"
  Write-Host "Backup of overwritten files: $backupDir"
  Write-Host "Next step (local only, no deploy): run unit tests, tsc, Vite build, and Firestore Rules Emulator."
} finally {
  if (Test-Path -LiteralPath $stagingDir) {
    Remove-Item -LiteralPath $stagingDir -Recurse -Force
  }
}
