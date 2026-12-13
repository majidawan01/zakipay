<#
.SYNOPSIS
  Runs backup.ps1 every day (Windows Scheduled Task "ZakiPay Daily Backup").

.DESCRIPTION
  NEEDS ADMINISTRATOR RIGHTS: right-click PowerShell > "Run as administrator".
  NEEDS the MongoDB Database Tools (mongodump). Check with:  mongodump --version
  (download: https://www.mongodb.com/try/download/database-tools)

  What it does:
    1. Checks that mongodump can be found and that -BackupRoot exists or can be created.
    2. Creates (or replaces) the Scheduled Task "ZakiPay Daily Backup" that runs backup.ps1
       every day at -Time as SYSTEM. If the PC was off at that time, it runs as soon as the PC
       is on again. It keeps the newest -Keep backups and logs to <BackupRoot>\backup.log.
    3. With -RunNow, runs the backup once straight away so you can check it.

  Use a folder on a fixed local disk (for example D:\ZakiPayBackups). SYSTEM cannot see mapped
  network drives, and USB drive letters can change, so copy to USB/cloud separately.

.PARAMETER BackupRoot
  Folder for the dated backups, for example D:\ZakiPayBackups.

.PARAMETER Time
  Time of day for the backup, 24-hour HH:mm. Default: 21:00.

.PARAMETER Keep
  Number of daily backups to keep. Default: 14.

.PARAMETER Database
  Database to back up. Default: zakipay.

.PARAMETER TaskName
  Default: "ZakiPay Daily Backup".

.PARAMETER RunNow
  Run the backup once right after registering.
#>
#Requires -RunAsAdministrator
param(
  [Parameter(Mandatory = $true)][string]$BackupRoot,
  [string]$Time = '21:00',
  [int]$Keep = 14,
  [string]$Database = 'zakipay',
  [string]$TaskName = 'ZakiPay Daily Backup',
  [switch]$RunNow
)

$ErrorActionPreference = 'Stop'
$BackupScript = Join-Path $PSScriptRoot 'backup.ps1'

if ($Time -notmatch '^([01]\d|2[0-3]):[0-5]\d$') { throw '-Time must look like 21:00' }
New-Item -ItemType Directory -Force -Path $BackupRoot | Out-Null
$BackupRoot = (Resolve-Path $BackupRoot).Path

$dump = Get-Command mongodump.exe -ErrorAction SilentlyContinue
if (-not $dump) {
  $dump = Get-ChildItem 'C:\Program Files\MongoDB\Tools\*\bin\' -Filter 'mongodump.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
}
if (-not $dump) {
  throw 'mongodump.exe was not found. Install the MongoDB Database Tools first: https://www.mongodb.com/try/download/database-tools'
}

$argsLine = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{0}" -BackupRoot "{1}" -Database "{2}" -Keep {3}' -f `
  $BackupScript, $BackupRoot, $Database, $Keep
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argsLine
$trigger = New-ScheduledTaskTrigger -Daily -At $Time
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
  -Description "Daily mongodump of '$Database' into $BackupRoot (keeps $Keep). Log: $BackupRoot\backup.log" -Force | Out-Null
Write-Host "Task '$TaskName' registered: every day at $Time, backups in $BackupRoot (keeps $Keep)." -ForegroundColor Green

if ($RunNow) {
  Start-ScheduledTask -TaskName $TaskName
  Write-Host 'Backup started. Check the result in a minute:'
  Write-Host "  Get-Content '$BackupRoot\backup.log' -Tail 5"
}
