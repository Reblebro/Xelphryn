$ErrorActionPreference = "Stop"
Write-Host "Installing Xelphryn for Windows..." -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js not found. Installing Node.js LTS via winget..." -ForegroundColor Yellow
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
  } else {
    Write-Error "Please install Node.js LTS from https://nodejs.org and re-run install.ps1"
  }
}

$InstallRoot = Join-Path $env:LOCALAPPDATA "Xelphryn"
$RepoDir = Join-Path $InstallRoot "repo"
New-Item -ItemType Directory -Force -Path $InstallRoot | Out-Null

if (Test-Path (Join-Path $PSScriptRoot "bin\xelphryn.cjs")) {
  $RepoDir = $PSScriptRoot
} else {
  $ZipFile = Join-Path $env:TEMP "xelphryn-main.zip"
  Invoke-WebRequest -Uri "https://github.com/Reblebro/XelphrynReblebro/Xelphryn/archive/refs/heads/main.zip" -OutFile $ZipFile -UseBasicParsing
  if (Test-Path $RepoDir) { Remove-Item -Recurse -Force $RepoDir }
  Expand-Archive -Path $ZipFile -DestinationPath $InstallRoot -Force
  Rename-Item -Path (Join-Path $InstallRoot "Xelphryn-main") -NewName "repo"
  Remove-Item -Force $ZipFile -ErrorAction SilentlyContinue
}

$CfgDir = Join-Path $env:APPDATA "xelphryn"
$PluginsDir = Join-Path $CfgDir "plugins"
$ThemesDir = Join-Path $CfgDir "themes"
New-Item -ItemType Directory -Force -Path $PluginsDir, $ThemesDir | Out-Null

Get-ChildItem -Path (Join-Path $RepoDir "plugins\*.js") -ErrorAction SilentlyContinue | ForEach-Object {
  $Dest = Join-Path $PluginsDir $_.Name
  if (-not (Test-Path $Dest)) {
    Copy-Item -Path $_.FullName -Destination $Dest
  }
}

Get-Process Discord -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1
node (Join-Path $RepoDir "bin\xelphryn.cjs") patch stable

try {
  $Action = New-ScheduledTaskAction -Execute "node.exe" -Argument "`"$RepoDir\bin\xelphryn.cjs`" patch stable"
  $Trigger = New-ScheduledTaskTrigger -AtLogOn
  Register-ScheduledTask -TaskName "XelphrynAutoRepatch" -Action $Action -Trigger $Trigger -Force | Out-Null
} catch {}

Write-Host "Xelphryn installed! Launch Discord and open User Settings -> Xelphryn." -ForegroundColor Green
