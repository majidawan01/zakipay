<#
.SYNOPSIS
  Stops ZakiPay and removes its start-up Scheduled Task.

.DESCRIPTION
  NEEDS ADMINISTRATOR RIGHTS: right-click PowerShell > "Run as administrator".

  What it does:
    1. Stops the Scheduled Task "ZakiPay App" (if it exists) and deletes it.
    2. Stops the runner (run-app.ps1) and the ZakiPay Node.js server it started,
       found by their command lines, so the app port is free again.
  It does not delete the project, the logs, the database or any backup.

.PARAMETER TaskName
  Name of the Scheduled Task. Default: "ZakiPay App".

.PARAMETER Quiet
  Print less (used by register-app-task.ps1 when it replaces the task).
#>
#Requires -RunAsAdministrator
param(
  [string]$TaskName = 'ZakiPay App',
  [switch]$Quiet
)

$ErrorActionPreference = 'Stop'

$task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($task) {
  Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  if (-not $Quiet) { Write-Host "Task '$TaskName' stopped and removed." -ForegroundColor Green }
} elseif (-not $Quiet) {
  Write-Host "No task called '$TaskName' was found."
}

# Stopping the task stops the runner, but a server it started can keep running, so stop both by command line.
$procs = Get-CimInstance Win32_Process | Where-Object {
  ($_.Name -eq 'powershell.exe' -and $_.CommandLine -like '*run-app.ps1*') -or
  ($_.Name -eq 'node.exe' -and $_.CommandLine -like '*server\src\production.js*')
}
foreach ($p in $procs) {
  Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
  if (-not $Quiet) { Write-Host ("Stopped {0} (process {1})." -f $p.Name, $p.ProcessId) }
}
