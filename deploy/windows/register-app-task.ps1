<#
.SYNOPSIS
  Makes ZakiPay start by itself whenever this PC starts (Windows Scheduled Task).

.DESCRIPTION
  NEEDS ADMINISTRATOR RIGHTS: right-click PowerShell > "Run as administrator".

  What it does:
    1. Checks that Node.js is installed, that server\.env exists and passes the
       production safety checks (npm run check:config), and that the app is built
       (client\dist\index.html). If anything is wrong it stops and changes nothing.
    2. Warns if ordinary users can change files in the project folder. The task runs
       as SYSTEM, so the folder must only be writable by administrators.
    3. Creates (or replaces) the Scheduled Task "ZakiPay App" that:
         - starts at system startup, before anyone logs in, as the SYSTEM account;
         - runs run-app.ps1, which starts the server, restarts it if it stops and writes
           logs to <LogDir>\app.log with size-based rotation;
         - is restarted by Windows every minute (up to 999 times) if the task itself fails;
         - has no time limit and keeps running on battery.
    4. With -StartNow, starts the task straight away.

  Nothing else is installed. Remove the task with unregister-app-task.ps1.

.PARAMETER ProjectDir
  The ZakiPay project folder. Default: two folders up from this script.

.PARAMETER LogDir
  Folder for the server logs. Default: <ProjectDir>\logs

.PARAMETER TaskName
  Name of the Scheduled Task. Default: "ZakiPay App".

.PARAMETER StartNow
  Start the task immediately after registering it.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\deploy\windows\register-app-task.ps1 -StartNow
#>
#Requires -RunAsAdministrator
param(
  [string]$ProjectDir,
  [string]$LogDir,
  [string]$TaskName = 'ZakiPay App',
  [switch]$StartNow
)

$ErrorActionPreference = 'Stop'

if (-not $ProjectDir) { $ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$ProjectDir = (Resolve-Path $ProjectDir).Path
if (-not $LogDir) { $LogDir = Join-Path $ProjectDir 'logs' }
$RunScript = Join-Path $ProjectDir 'deploy\windows\run-app.ps1'

Write-Host "ZakiPay: registering the start-up task" -ForegroundColor Cyan
Write-Host "  Project folder: $ProjectDir"

# 1. Checks -------------------------------------------------------------------
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js was not found. Install Node.js LTS from nodejs.org first.' }
$NodeExe = $node.Source
Write-Host "  Node.js: $NodeExe ($(& $NodeExe --version))"

if (-not (Test-Path (Join-Path $ProjectDir 'server\.env'))) {
  throw 'server\.env is missing. Copy server\.env.example to server\.env and fill it in (see docs\INSTALL.md).'
}
if (-not (Test-Path (Join-Path $ProjectDir 'client\dist\index.html'))) {
  throw 'The app is not built. Run "npm run build:all" in the project folder first.'
}
if (-not (Test-Path (Join-Path $ProjectDir 'server\node_modules'))) {
  throw 'server\node_modules is missing. Run "npm run install:all" in the project folder first.'
}

& $NodeExe (Join-Path $ProjectDir 'server\scripts\check-config.js')
if ($LASTEXITCODE -ne 0) { throw 'server\.env failed the production safety checks above. Fix it and run this script again.' }

# 2. Folder permissions -------------------------------------------------------
$acl = Get-Acl $ProjectDir
$risky = $acl.Access | Where-Object {
  $_.AccessControlType -eq 'Allow' -and
  $_.IdentityReference -match '\\(Users|Authenticated Users|Everyone)$|^Everyone$' -and
  ($_.FileSystemRights -band ([System.Security.AccessControl.FileSystemRights]'Write, Modify, FullControl')) -ne 0
}
if ($risky) {
  Write-Warning ("Ordinary users can change files in $ProjectDir. The task runs as SYSTEM, so anyone who can edit " +
    "these files could run programs as SYSTEM. Keep the project in a folder like C:\ZakiPay that only administrators can change " +
    "(see docs\INSTALL.md).")
}

# 3. The task -----------------------------------------------------------------
$argsLine = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}" -ProjectDir "{1}" -LogDir "{2}" -NodeExe "{3}"' -f `
  $RunScript, $ProjectDir, $LogDir, $NodeExe
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argsLine -WorkingDirectory $ProjectDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew

if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Write-Host "  A task called '$TaskName' already exists: stopping and replacing it."
  & (Join-Path $PSScriptRoot 'unregister-app-task.ps1') -TaskName $TaskName -Quiet
}

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
  -Description 'Starts the ZakiPay receipt app (Node.js) at system startup and keeps it running. Logs: see run-app.ps1.' | Out-Null
Write-Host "  Task '$TaskName' registered: runs at every system startup as SYSTEM." -ForegroundColor Green

if ($StartNow) {
  Start-ScheduledTask -TaskName $TaskName
  Write-Host "  Task started."
}

$port = 4000
$portLine = Select-String -Path (Join-Path $ProjectDir 'server\.env') -Pattern '^\s*PORT\s*=\s*(\d+)' | Select-Object -First 1
if ($portLine) { $port = [int]$portLine.Matches[0].Groups[1].Value }

Write-Host ''
Write-Host 'Next:'
Write-Host "  - Logs:      $LogDir\app.log"
Write-Host "  - Check:     Get-ScheduledTask -TaskName '$TaskName' | Get-ScheduledTaskInfo"
Write-Host "  - On this PC open http://localhost:$port ; phones need the firewall rule (add-firewall-rule.ps1)."
