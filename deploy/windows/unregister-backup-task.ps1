<#
.SYNOPSIS
  Removes the "ZakiPay Daily Backup" Scheduled Task.

.DESCRIPTION
  NEEDS ADMINISTRATOR RIGHTS: right-click PowerShell > "Run as administrator".
  Only removes the task. Existing backup folders and backup.log are kept.
#>
#Requires -RunAsAdministrator
param([string]$TaskName = 'ZakiPay Daily Backup')

$ErrorActionPreference = 'Stop'
if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Host "Task '$TaskName' removed. Existing backups were not touched." -ForegroundColor Green
} else {
  Write-Host "No task called '$TaskName' was found."
}
