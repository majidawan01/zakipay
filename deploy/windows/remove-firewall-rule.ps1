<#
.SYNOPSIS
  Removes the ZakiPay Windows Firewall rule added by add-firewall-rule.ps1.

.DESCRIPTION
  NEEDS ADMINISTRATOR RIGHTS: right-click PowerShell > "Run as administrator".
  Deletes every firewall rule in the "ZakiPay" group. Phones can then no longer open the app;
  the app itself keeps running on this PC.
#>
#Requires -RunAsAdministrator
$ErrorActionPreference = 'Stop'

$rules = Get-NetFirewallRule -Group 'ZakiPay' -ErrorAction SilentlyContinue
if ($rules) {
  $rules | ForEach-Object { Write-Host "Removing firewall rule: $($_.DisplayName)" }
  $rules | Remove-NetFirewallRule
  Write-Host 'Done.' -ForegroundColor Green
} else {
  Write-Host 'No ZakiPay firewall rule was found.'
}
